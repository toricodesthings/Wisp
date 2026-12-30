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
fn crop_rect_maps_top_center_across_fits_and_dpi() {
    for (img, scale, fit, want) in [
        ((1920, 1080), 1.0, WallpaperFit::Fill, (520, 0, 880, 560)),
        ((1920, 1080), 1.25, WallpaperFit::Fill, (410, 0, 1100, 700)),
        ((960, 1080), 1.0, WallpaperFit::Stretch, (260, 0, 440, 560)),
        ((1920, 1080), 1.0, WallpaperFit::Center, (520, 0, 880, 560)),
    ] {
        assert_eq!(
            crop_rect(img.0, img.1, 1920, 1080, scale, fit),
            want,
            "{fit:?} @{scale}"
        );
    }
    assert_eq!(
        crop_rect(3840, 2160, 3840, 2160, 1.5, WallpaperFit::Fill),
        (1260, 0, 1320, 840)
    );
}

#[test]
fn crop_rect_stays_inside_the_image() {
    for fit in [
        WallpaperFit::Fill,
        WallpaperFit::Fit,
        WallpaperFit::Stretch,
        WallpaperFit::Tile,
        WallpaperFit::Center,
        WallpaperFit::Span,
    ] {
        for img in [(3840, 2160), (1920, 1080), (800, 600), (400, 300)] {
            assert_crop_inside(img, fit);
        }
    }
}

fn assert_crop_inside((img_w, img_h): (u32, u32), fit: WallpaperFit) {
    for scale in [1.0, 1.25, 1.5] {
        let (x, y, w, h) = crop_rect(img_w, img_h, 1920, 1080, scale, fit);
        let inside = w >= 1 && h >= 1 && x + w <= img_w && y + h <= img_h;
        assert!(inside, "{fit:?} {img_w}x{img_h}@{scale}: {x},{y} {w}x{h}");
    }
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

fn flat_png() -> Vec<u8> {
    let rgb = vec![120u8; MICA_TEX_W * MICA_TEX_H * 3];
    encode_rgb_png(&rgb, MICA_TEX_W as u32, MICA_TEX_H as u32)
}

#[test]
fn encode_rgb_png_opens_with_signature_and_header_within_budget() {
    let png = flat_png();
    assert!(png.starts_with(&[137, 80, 78, 71, 13, 10, 26, 10]));
    assert!(png.len() < 24_000, "PNG too large: {} bytes", png.len());
    let size = [(MICA_TEX_W as u32).to_be_bytes(), (MICA_TEX_H as u32).to_be_bytes()].concat();
    assert_eq!(&png[8..16], [&13u32.to_be_bytes()[..], b"IHDR"].concat());
    assert_eq!(&png[16..24], size);
    assert!(to_data_url(&png).starts_with("data:image/png;base64,iVBORw0KGgo"));
}

#[test]
fn encode_rgb_png_closes_its_chunks() {
    let png = flat_png();
    let idat_len = u32::from_be_bytes(png[33..37].try_into().unwrap()) as usize;
    let iend = 33 + 4 + 4 + idat_len + 4;
    assert_eq!(&png[37..41], b"IDAT");
    assert_eq!(&png[iend..iend + 8], [&0u32.to_be_bytes()[..], b"IEND"].concat());
    assert_eq!(iend + 12, png.len());
}

#[test]
fn clip_radius_and_blur_sigma_scale_with_dpi() {
    assert!((squircle_clip_radius(40.0, 1.0) - 32.8).abs() < 0.05);
    assert!((squircle_clip_radius(22.0, 1.5) - 27.06).abs() < 0.05);
    assert_eq!(squircle_clip_radius(-5.0, 1.0), 0.0);
    assert_eq!([1.0, 1.5, 3.0].map(blur_sigma), [30.0, 45.0, 64.0]);
}

#[test]
fn backdrop_shows_only_when_enabled_visible_and_not_hidden() {
    assert!(should_show_backdrop(true, true, false));
    assert!(!should_show_backdrop(false, true, false));
    assert!(!should_show_backdrop(true, false, false));
    assert!(!should_show_backdrop(true, true, true));
}

#[test]
fn spring_curves_run_from_zero_to_one() {
    for curve in [&UNFOLD_CURVE[..], &FOLD_CURVE[..]] {
        assert_eq!((curve.first(), curve.last()), (Some(&0.0), Some(&1.0)));
    }
}

#[test]
fn clip_arc_stays_close_to_the_css_squircle_on_the_diagonal() {
    let css_exponent = 2f64.powf(1.3);
    for (radius, scale) in [(40.0, 1.0), (40.0, 1.5), (40.0, 2.0)] {
        let squircle = radius * scale * (1.0 - 0.5f64.powf(1.0 / css_exponent));
        let arc = f64::from(squircle_clip_radius(radius, scale)) * (1.0 - std::f64::consts::FRAC_1_SQRT_2);
        let gap = (squircle - arc) * std::f64::consts::SQRT_2;
        assert!(gap.abs() < 0.55 * scale, "{gap} px at {scale}x");
    }
}
