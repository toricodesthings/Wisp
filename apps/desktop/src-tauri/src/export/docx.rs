use docx_rs::{
    AbstractNumbering, BorderType, Docx, Hyperlink, HyperlinkType, IndentLevel, Level, LevelJc, LevelText,
    NumberFormat, Numbering, NumberingId, Paragraph, ParagraphBorder, ParagraphBorderPosition, ParagraphBorders, Run,
    RunFonts, Shading, Start,
};
use serde_json::Value;
use std::io::Cursor;

const BULLET_NUM_ID: usize = 1;
const DECIMAL_NUM_ID: usize = 2;

fn make_numbering() -> (AbstractNumbering, AbstractNumbering) {
    let mut bullets = AbstractNumbering::new(BULLET_NUM_ID);
    let mut decimals = AbstractNumbering::new(DECIMAL_NUM_ID);
    for level in 0..5usize {
        let left = 720 * (level as i32 + 1);
        bullets = bullets.add_level(
            Level::new(
                level,
                Start::new(1),
                NumberFormat::new("bullet"),
                LevelText::new("•"),
                LevelJc::new("left"),
            )
            .indent(Some(left), Some(docx_rs::SpecialIndentType::Hanging(360)), None, None),
        );
        decimals = decimals.add_level(
            Level::new(
                level,
                Start::new(1),
                NumberFormat::new("decimal"),
                LevelText::new(format!("%{}.", level + 1)),
                LevelJc::new("left"),
            )
            .indent(Some(left), Some(docx_rs::SpecialIndentType::Hanging(360)), None, None),
        );
    }
    (bullets, decimals)
}

fn base_run(text: &str, size_half_pt: usize, bold_default: bool, italic_default: bool) -> Run {
    let mut run = Run::new()
        .add_text(text)
        .size(size_half_pt)
        .fonts(RunFonts::new().ascii("Calibri").hi_ansi("Calibri"));
    if bold_default {
        run = run.bold();
    }
    if italic_default {
        run = run.italic();
    }
    run
}

fn append_inline(
    mut p: Paragraph,
    nodes: Option<&Vec<Value>>,
    size_half_pt: usize,
    bold_default: bool,
    italic_default: bool,
) -> Paragraph {
    let Some(list) = nodes else {
        return p;
    };
    for node in list {
        let kind = node.get("type").and_then(Value::as_str).unwrap_or("");
        if kind == "hardBreak" {
            p = p.add_run(Run::new().add_break(docx_rs::BreakType::TextWrapping));
            continue;
        }
        if kind != "text" {
            continue;
        }
        let text = node.get("text").and_then(Value::as_str).unwrap_or("");
        let marks = node.get("marks").and_then(Value::as_array);
        let mut run = base_run(text, size_half_pt, bold_default, italic_default);
        let mut link_href: Option<String> = None;

        if let Some(marks) = marks {
            for mark in marks {
                match mark.get("type").and_then(Value::as_str).unwrap_or("") {
                    "bold" => run = run.bold(),
                    "italic" => run = run.italic(),
                    "underline" => run = run.underline("single"),
                    "strike" => run = run.strike(),
                    "highlight" => run = run.highlight("yellow"),
                    "code" => {
                        run = run
                            .fonts(RunFonts::new().ascii("Consolas").hi_ansi("Consolas"))
                            .size(20);
                    }
                    "link" => {
                        if let Some(href) = mark.get("attrs").and_then(|a| a.get("href")).and_then(Value::as_str) {
                            link_href = Some(href.to_owned());
                            run = run.color("1F5FBF").underline("single");
                        }
                    }
                    _ => {}
                }
            }
        }

        if let Some(href) = link_href {
            let link = Hyperlink::new(href, HyperlinkType::External).add_run(run);
            p = p.add_hyperlink(link);
        } else {
            p = p.add_run(run);
        }
    }
    p
}

const MAX_LIST_DEPTH: usize = 32;

fn append_list(mut docx: Docx, node: &Value, depth: usize) -> Docx {
    if depth >= MAX_LIST_DEPTH {
        return docx;
    }
    let list_type = node.get("type").and_then(Value::as_str).unwrap_or("");
    let level = depth.min(4);
    let Some(items) = node.get("content").and_then(Value::as_array) else {
        return docx;
    };
    for item in items {
        let checked = item
            .get("attrs")
            .and_then(|a| a.get("checked"))
            .and_then(Value::as_bool)
            .unwrap_or(false);
        let Some(children) = item.get("content").and_then(Value::as_array) else {
            continue;
        };
        for (ci, child) in children.iter().enumerate() {
            let ck = child.get("type").and_then(Value::as_str).unwrap_or("");
            if matches!(ck, "bulletList" | "orderedList" | "taskList") {
                docx = append_list(docx, child, depth + 1);
                continue;
            }
            let mut p = Paragraph::new();
            if ci == 0 {
                match list_type {
                    "bulletList" => {
                        p = p.numbering(NumberingId::new(BULLET_NUM_ID), IndentLevel::new(level));
                    }
                    "orderedList" => {
                        p = p.numbering(NumberingId::new(DECIMAL_NUM_ID), IndentLevel::new(level));
                    }
                    "taskList" => {
                        let indent = 360 * (level as i32 + 1);
                        p = p.indent(Some(indent), None, None, None).add_run(
                            Run::new()
                                .add_text(if checked { "☑ " } else { "☐ " })
                                .size(22)
                                .fonts(RunFonts::new().ascii("Segoe UI Symbol").hi_ansi("Segoe UI Symbol")),
                        );
                    }
                    _ => {}
                }
            }
            p = append_inline(p, child.get("content").and_then(Value::as_array), 22, false, false);
            docx = docx.add_paragraph(p);
        }
    }
    docx
}

fn append_block(mut docx: Docx, node: &Value) -> Docx {
    let kind = node.get("type").and_then(Value::as_str).unwrap_or("");
    let content = node.get("content").and_then(Value::as_array);
    match kind {
        "heading" => {
            let level = node
                .get("attrs")
                .and_then(|a| a.get("level"))
                .and_then(Value::as_u64)
                .unwrap_or(1);
            let size = if level == 1 { 44 } else { 30 };
            let p = append_inline(Paragraph::new(), content, size, true, false);
            docx = docx.add_paragraph(p);
        }
        "paragraph" => {
            let p = append_inline(Paragraph::new(), content, 22, false, false);
            docx = docx.add_paragraph(p);
        }
        "bulletList" | "orderedList" | "taskList" => {
            docx = append_list(docx, node, 0);
        }
        "blockquote" => {
            if let Some(children) = content {
                for child in children {
                    let mut p = Paragraph::new().indent(Some(720), None, None, None);
                    p.property = p.property.set_borders(
                        ParagraphBorders::new().set(
                            ParagraphBorder::new(ParagraphBorderPosition::Left)
                                .val(BorderType::Single)
                                .size(12)
                                .color("999999"),
                        ),
                    );
                    p = append_inline(p, child.get("content").and_then(Value::as_array), 22, false, true);
                    docx = docx.add_paragraph(p);
                }
            }
        }
        "codeBlock" => {
            let code: String = content
                .into_iter()
                .flatten()
                .filter_map(|n| n.get("text").and_then(Value::as_str))
                .collect();
            for line in code.lines() {
                let mut p = Paragraph::new().indent(Some(360), None, None, None).add_run(
                    Run::new()
                        .add_text(line)
                        .size(20)
                        .fonts(RunFonts::new().ascii("Consolas").hi_ansi("Consolas")),
                );
                p.property = p.property.shading(Shading::new().fill("F3F3F3"));
                docx = docx.add_paragraph(p);
            }
        }
        "horizontalRule" => {
            let mut p = Paragraph::new();
            p.property = p.property.set_borders(
                ParagraphBorders::new().set(
                    ParagraphBorder::new(ParagraphBorderPosition::Bottom)
                        .val(BorderType::Single)
                        .size(6)
                        .color("CCCCCC"),
                ),
            );
            docx = docx.add_paragraph(p);
        }
        _ => {}
    }
    docx
}

pub fn build(doc: &Value) -> Result<Vec<u8>, String> {
    let (bullets, decimals) = make_numbering();
    let mut docx = Docx::new()
        .add_abstract_numbering(bullets)
        .add_abstract_numbering(decimals)
        .add_numbering(Numbering::new(BULLET_NUM_ID, BULLET_NUM_ID))
        .add_numbering(Numbering::new(DECIMAL_NUM_ID, DECIMAL_NUM_ID));

    if let Some(blocks) = doc.get("content").and_then(Value::as_array) {
        for block in blocks {
            docx = append_block(docx, block);
        }
    }

    let mut buf = Cursor::new(Vec::new());
    docx.build()
        .pack(&mut buf)
        .map_err(|e| format!("could not build Word document: {e}"))?;
    Ok(buf.into_inner())
}
