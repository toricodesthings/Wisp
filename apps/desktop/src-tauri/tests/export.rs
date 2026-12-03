use serde_json::json;
use std::io::{Cursor, Read};
use wisp_lib::export::{docx, pdf, sanitize_filename, validate_request};
use wisp_lib::notes::MAX_BYTES;

#[test]
fn docx_builds_valid_ooxml_with_headings_marks_links_lists_and_checklists() {
    let doc = json!({
        "type": "doc",
        "content": [
            { "type": "heading", "attrs": { "level": 1 }, "content": [{ "type": "text", "text": "Wisp 1.2 plan" }] },
            { "type": "heading", "attrs": { "level": 2 }, "content": [{ "type": "text", "text": "Details" }] },
            {
                "type": "paragraph",
                "content": [
                    { "type": "text", "text": "Bold", "marks": [{ "type": "bold" }] },
                    { "type": "text", "text": " " },
                    { "type": "text", "text": "Mark", "marks": [{ "type": "highlight" }] },
                    { "type": "text", "text": " " },
                    { "type": "text", "text": "Site", "marks": [{ "type": "link", "attrs": { "href": "https://wisp.app" } }] }
                ]
            },
            {
                "type": "bulletList",
                "content": [{
                    "type": "listItem",
                    "content": [
                        { "type": "paragraph", "content": [{ "type": "text", "text": "Outer" }] },
                        {
                            "type": "bulletList",
                            "content": [{
                                "type": "listItem",
                                "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Inner" }] }]
                            }]
                        }
                    ]
                }]
            },
            {
                "type": "taskList",
                "content": [
                    {
                        "type": "taskItem",
                        "attrs": { "checked": true },
                        "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Done item" }] }]
                    },
                    {
                        "type": "taskItem",
                        "attrs": { "checked": false },
                        "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Open item" }] }]
                    }
                ]
            },
            {
                "type": "blockquote",
                "content": [{ "type": "paragraph", "content": [{ "type": "text", "text": "Quoted line" }] }]
            },
            {
                "type": "codeBlock",
                "content": [{ "type": "text", "text": "let x = 1;" }]
            },
            { "type": "horizontalRule" }
        ]
    });

    let bytes = docx::build(&doc).unwrap();
    let mut archive = zip::ZipArchive::new(Cursor::new(bytes)).unwrap();
    let mut xml = String::new();
    archive
        .by_name("word/document.xml")
        .unwrap()
        .read_to_string(&mut xml)
        .unwrap();

    assert!(xml.contains("Wisp 1.2 plan"));
    assert!(xml.contains("<w:b"));
    assert!(xml.contains("<w:highlight"));
    assert!(xml.contains("<w:hyperlink"));
    assert!(xml.contains("<w:numPr"));
    assert!(xml.contains("☑ "));
    assert!(xml.contains("☐ "));
    assert!(xml.contains("let x = 1;"));
}

#[test]
fn validate_request_rejects_unknown_formats_and_oversize_payloads() {
    assert!(validate_request("md", "{}", "", "hi").is_ok());
    assert!(validate_request("docx", "{}", "", "").is_ok());
    assert!(validate_request("html", "{}", "", "").is_err());

    let big = "x".repeat(MAX_BYTES + 1);
    assert!(validate_request("txt", "{}", "", &big).is_err());
    assert!(validate_request("docx", &big, "", "").is_err());
}

#[test]
fn sanitize_filename_matches_ts_rules_and_pdf_template_has_csp() {
    assert_eq!(
        sanitize_filename(r#"Plan: <v1> / "final"? *yes*|no	"#),
        "Plan v1 final yesno"
    );
    assert_eq!(sanitize_filename("   ///   "), "Untitled");
    assert_eq!(sanitize_filename(&"a".repeat(100)).len(), 80);

    let html = pdf::render_html(r#"<p>Hello</p><input type="checkbox" checked>"#);
    assert!(html.contains("default-src 'none'"));
    assert!(html.contains("☑"));

    let mut nested = json!({ "type": "paragraph", "content": [{ "type": "text", "text": "deep" }] });
    for _ in 0..80 {
        nested = json!({
            "type": "bulletList",
            "content": [{ "type": "listItem", "content": [nested] }]
        });
    }
    let deep_doc = json!({ "type": "doc", "content": [nested] });
    assert!(docx::build(&deep_doc).is_ok());
}
