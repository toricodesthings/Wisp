use wisp_lib::backdrop::{
    FOLD_CURVE, MICA_BLUR_RADIUS, MICA_TEX_H, MICA_TEX_W, UNFOLD_CURVE, WallpaperFit, apply_mica_material, blur_sigma,
    box_blur_3pass, crop_rect, encode_rgb_png, is_live_wallpaper_exe, should_show_backdrop, solid_mica_rgb,
    squircle_clip_radius, to_data_url,
};

fn wcag_luminance(rgb: &[u8]) -> f64 {
    let chan = |v: u8| {
        let c = f64::from(v) / 255.0;
        if c <= 0.04045 {
            c / 12.92
        } else {
            ((c + 0.055) / 1.055).powf(2.4)
        }
    };
    0.2126 * chan(rgb[0]) + 0.7152 * chan(rgb[1]) + 0.0722 * chan(rgb[2])
}

#[test]
#[expect(clippy::cognitive_complexity)]
fn crop_rect_maps_top_center_across_fits_and_dpi() {
    // 1920x1080 wallpaper on 1920x1080 monitor at 1.0 DPI -> centered 880x560 at top.
    assert_eq!(
        crop_rect(1920, 1080, 1920, 1080, 1.0, WallpaperFit::Fill),
        (520, 0, 880, 560)
    );
    // 1.25 DPI -> 1100x700 physical strip centered on 1920 -> x=410..1510, y=0..700.
    assert_eq!(
        crop_rect(1920, 1080, 1920, 1080, 1.25, WallpaperFit::Fill),
        (410, 0, 1100, 700)
    );
    // 1.5 DPI on 3840x2160 monitor with 3840x2160 image -> 1320x840 physical strip.
    assert_eq!(
        crop_rect(3840, 2160, 3840, 2160, 1.5, WallpaperFit::Fill),
        (1260, 0, 1320, 840)
    );

    // Never exceeds image bounds across every fit mode and small/odd dimensions.
    for fit in [
        WallpaperFit::Fill,
        WallpaperFit::Fit,
        WallpaperFit::Stretch,
        WallpaperFit::Tile,
        WallpaperFit::Center,
        WallpaperFit::Span,
    ] {
        for &(img_w, img_h) in &[(3840, 2160), (1920, 1080), (800, 600), (400, 300)] {
            for &scale in &[1.0, 1.25, 1.5] {
                let (x, y, w, h) = crop_rect(img_w, img_h, 1920, 1080, scale, fit);
                assert!(w >= 1 && h >= 1, "{fit:?} {img_w}x{img_h}@{scale}");
                assert!(x + w <= img_w, "{fit:?} x+w={} > {img_w}", x + w);
                assert!(y + h <= img_h, "{fit:?} y+h={} > {img_h}", y + h);
            }
        }
    }

    // Stretch maps non-uniformly from monitor to image aspect ratio.
    assert_eq!(
        crop_rect(960, 1080, 1920, 1080, 1.0, WallpaperFit::Stretch),
        (260, 0, 440, 560)
    );
    // Center maps 1:1 image pixels centered on monitor.
    assert_eq!(
        crop_rect(1920, 1080, 1920, 1080, 1.0, WallpaperFit::Center),
        (520, 0, 880, 560)
    );
}

#[test]
fn box_blur_preserves_uniform_color_and_smooths_checkerboard() {
    let mut uniform = vec![0u8; MICA_TEX_W * MICA_TEX_H * 3];
    for px in uniform.as_chunks_mut::<3>().0 {
        px.copy_from_slice(&[42, 137, 211]);
    }
    let expected = uniform.clone();
    box_blur_3pass(&mut uniform, MICA_TEX_W, MICA_TEX_H, MICA_BLUR_RADIUS);
    assert_eq!(uniform, expected);

    let mut checker = vec![0u8; MICA_TEX_W * MICA_TEX_H * 3];
    for y in 0..MICA_TEX_H {
        for x in 0..MICA_TEX_W {
            let v = if (x + y) % 2 == 0 { 255 } else { 0 };
            let i = (y * MICA_TEX_W + x) * 3;
            checker[i] = v;
            checker[i + 1] = v;
            checker[i + 2] = v;
        }
    }
    let variance = |buf: &[u8]| {
        let n = buf.len() as f64;
        let mean = buf.iter().map(|&b| f64::from(b)).sum::<f64>() / n;
        buf.iter().map(|&b| (f64::from(b) - mean).powi(2)).sum::<f64>() / n
    };
    let before = variance(&checker);
    box_blur_3pass(&mut checker, MICA_TEX_W, MICA_TEX_H, MICA_BLUR_RADIUS);
    let after = variance(&checker);
    assert!(
        after < before * 0.05,
        "expected >95% variance reduction: before={before:.2}, after={after:.2}"
    );
}

#[test]
fn apply_mica_material_guarantees_wcag_bounds_and_preserves_hue() {
    let white = [255, 255, 255];
    let black = [0, 0, 0];

    let dark_over_white = apply_mica_material(&white, true);
    let y_dark = wcag_luminance(&dark_over_white);
    assert!(y_dark <= 0.032, "dark over white Y={y_dark:.4} exceeded 0.032");

    let light_over_black = apply_mica_material(&black, false);
    let y_light = wcag_luminance(&light_over_black);
    assert!(y_light >= 0.79, "light over black Y={y_light:.4} below 0.79");

    let warm = apply_mica_material(&[0xff, 0x6a, 0x00], true);
    let cool = apply_mica_material(&[0x00, 0x66, 0xff], true);
    assert!(warm[0] > warm[2], "warm wallpaper should stay warmer: {warm:?}");
    assert!(cool[2] > cool[0], "cool wallpaper should stay cooler: {cool:?}");
    assert!(
        i16::from(warm[0]) - i16::from(cool[0]) >= 10,
        "warm vs cool red shift too weak: warm={warm:?}, cool={cool:?}"
    );
}

#[test]
fn solid_mica_and_live_wallpaper_exe_detection() {
    let dark_neutral = solid_mica_rgb([0, 0, 0], true);
    let light_neutral = solid_mica_rgb([255, 255, 255], false);
    assert_eq!(dark_neutral.len(), 3);
    assert_eq!(light_neutral.len(), 3);
    assert!(wcag_luminance(&dark_neutral) <= 0.032);
    assert!(wcag_luminance(&light_neutral) >= 0.79);

    assert!(is_live_wallpaper_exe("wallpaper64.exe"));
    assert!(is_live_wallpaper_exe("Wallpaper32.EXE"));
    assert!(is_live_wallpaper_exe("WALLPAPER64.EXE"));
    assert!(!is_live_wallpaper_exe("explorer.exe"));
    assert!(!is_live_wallpaper_exe("wallpaper.exe"));
}

#[test]
#[expect(clippy::cognitive_complexity)]
fn encode_rgb_png_emits_valid_structure_within_budget() {
    let rgb = vec![120u8; MICA_TEX_W * MICA_TEX_H * 3];
    let png = encode_rgb_png(&rgb, MICA_TEX_W as u32, MICA_TEX_H as u32);

    assert!(png.starts_with(&[137, 80, 78, 71, 13, 10, 26, 10]));
    assert!(png.len() < 24_000, "PNG too large: {} bytes", png.len());

    // IHDR chunk at byte 8: length=13, type="IHDR", width=96, height=64.
    assert_eq!(&png[8..12], &13u32.to_be_bytes());
    assert_eq!(&png[12..16], b"IHDR");
    assert_eq!(&png[16..20], &(MICA_TEX_W as u32).to_be_bytes());
    assert_eq!(&png[20..24], &(MICA_TEX_H as u32).to_be_bytes());

    // IDAT chunk starts right after IHDR (8 + 4 + 4 + 13 + 4 = 33).
    let idat_len = u32::from_be_bytes(png[33..37].try_into().unwrap()) as usize;
    assert_eq!(&png[37..41], b"IDAT");

    // IEND chunk follows IDAT.
    let iend_pos = 33 + 4 + 4 + idat_len + 4;
    assert_eq!(&png[iend_pos..iend_pos + 4], &0u32.to_be_bytes());
    assert_eq!(&png[iend_pos + 4..iend_pos + 8], b"IEND");
    assert_eq!(iend_pos + 12, png.len());

    let url = to_data_url(&png);
    assert!(url.starts_with("data:image/png;base64,iVBORw0KGgo"));
}

#[test]
#[expect(clippy::cognitive_complexity)]
fn live_blur_clip_radius_and_spring_curves_are_well_formed() {
    assert!((squircle_clip_radius(34.0, 1.0) - 27.2).abs() < 0.05);
    assert!((squircle_clip_radius(18.0, 1.5) - 21.6).abs() < 0.05);
    assert_eq!(squircle_clip_radius(-5.0, 1.0), 0.0);
    assert_eq!(blur_sigma(1.0), 30.0);
    assert_eq!(blur_sigma(1.5), 45.0);
    assert_eq!(blur_sigma(3.0), 64.0);
    assert!(should_show_backdrop(true, true, false));
    assert!(!should_show_backdrop(false, true, false));
    assert!(!should_show_backdrop(true, false, false));
    assert!(!should_show_backdrop(true, true, true));
    assert_eq!(UNFOLD_CURVE[0], 0.0);
    assert_eq!(*UNFOLD_CURVE.last().unwrap(), 1.0);
    assert_eq!(FOLD_CURVE[0], 0.0);
    assert_eq!(*FOLD_CURVE.last().unwrap(), 1.0);
}
