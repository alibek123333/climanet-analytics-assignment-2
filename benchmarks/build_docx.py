import os
import re
import zipfile
from xml.sax.saxutils import escape

def run_xml(text, bold=False, italic=False, color="1E293B", size=21, font="Calibri"):
    rpr = [f'<w:rFonts w:ascii="{font}" w:hAnsi="{font}" w:cs="{font}"/>']
    if bold:
        rpr.append("<w:b/>")
    if italic:
        rpr.append("<w:i/>")
    if color:
        rpr.append(f'<w:color w:val="{color}"/>')
    rpr.append(f'<w:sz w:val="{size}"/><w:szCs w:val="{size}"/>')
    return f'<w:r><w:rPr>{"".join(rpr)}</w:rPr><w:t xml:space="preserve">{escape(text)}</w:t></w:r>'

def inline_runs(text, base_size=21, base_color="1E293B"):
    # Parse **bold**, *italic*, and `code`
    pattern = re.compile(r'(\*\*.*?\*\*|`[^`]+`|\*[^*]+\*)')
    parts = pattern.split(text)
    out = []
    for p in parts:
        if not p:
            continue
        if p.startswith("**") and p.endswith("**"):
            out.append(run_xml(p[2:-2], bold=True, color=base_color, size=base_size))
        elif p.startswith("`") and p.endswith("`"):
            out.append(run_xml(p[1:-1], bold=False, color="0369A1", size=base_size - 2, font="Consolas"))
        elif p.startswith("*") and p.endswith("*"):
            out.append(run_xml(p[1:-1], italic=True, color=base_color, size=base_size))
        else:
            out.append(run_xml(p, color=base_color, size=base_size))
    return "".join(out)

def paragraph_xml(inner, space_before=0, space_after=100, line=260, align=None, shading=None, border_left=None, indent_left=0):
    ppr = [f'<w:spacing w:before="{space_before}" w:after="{space_after}" w:line="{line}" w:lineRule="auto"/>']
    if align:
        ppr.append(f'<w:jc w:val="{align}"/>')
    if shading:
        ppr.append(f'<w:shd w:val="clear" w:color="auto" w:fill="{shading}"/>')
    if border_left:
        ppr.append(f'<w:pBdr><w:left w:val="single" w:sz="18" w:space="10" w:color="{border_left}"/></w:pBdr>')
    if indent_left:
        ppr.append(f'<w:ind w:left="{indent_left}"/>')
    return f'<w:p><w:pPr>{"".join(ppr)}</w:pPr>{inner}</w:p>'

def table_xml(rows):
    if not rows:
        return ""
    ncols = max(len(r) for r in rows)
    col_w = int(9360 / max(1, ncols))
    grid = "".join(f'<w:gridCol w:w="{col_w}"/>' for _ in range(ncols))
    tbl_pr = (
        '<w:tblPr>'
        '<w:tblW w:w="9360" w:type="dxa"/>'
        '<w:tblBorders>'
        '<w:top w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
        '<w:left w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
        '<w:bottom w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
        '<w:right w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
        '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>'
        '<w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>'
        '</w:tblBorders>'
        '<w:tblCellMar><w:top w:w="80" w:type="dxa"/><w:left w:w="100" w:type="dxa"/>'
        '<w:bottom w:w="80" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar>'
        '</w:tblPr>'
    )
    xml_rows = []
    for r_idx, row in enumerate(rows):
        is_hdr = r_idx == 0
        fill = "0F172A" if is_hdr else ("F8FAFC" if r_idx % 2 == 0 else "FFFFFF")
        tcolor = "FFFFFF" if is_hdr else "1E293B"
        cells = []
        for c_idx in range(ncols):
            txt = row[c_idx].strip() if c_idx < len(row) else ""
            tc_pr = f'<w:tcPr><w:tcW w:w="{col_w}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="{fill}"/></w:tcPr>'
            p = paragraph_xml(
                run_xml(txt.replace("**", "").replace("`", ""), bold=is_hdr or txt.startswith("**"), color=tcolor, size=18),
                space_before=20,
                space_after=20,
                line=220,
            )
            cells.append(f'<w:tc>{tc_pr}{p}</w:tc>')
        xml_rows.append(f'<w:tr>{"".join(cells)}</w:tr>')
    return f'<w:tbl>{tbl_pr}<w:tblGrid>{grid}</w:tblGrid>{"".join(xml_rows)}</w:tbl>' + paragraph_xml("", space_after=80)

def md_to_body_xml(md_text):
    lines = md_text.splitlines()
    body = []
    i = 0
    while i < len(lines):
        line = lines[i]
        stripped = line.strip()

        if not stripped:
            i += 1
            continue

        if stripped == "---":
            body.append(
                '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="4" w:color="CBD5E1"/></w:pBdr>'
                '<w:spacing w:before="80" w:after="120"/></w:pPr></w:p>'
            )
            i += 1
            continue

        # Code block
        if stripped.startswith("```"):
            i += 1
            code_lines = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                code_lines.append(lines[i])
                i += 1
            i += 1
            for cl in code_lines:
                body.append(
                    paragraph_xml(
                        run_xml(cl if cl else " ", color="0F172A", size=17, font="Consolas"),
                        space_before=10,
                        space_after=10,
                        line=210,
                        shading="F1F5F9",
                        indent_left=180,
                    )
                )
            continue

        # Markdown table
        if stripped.startswith("|") and stripped.endswith("|"):
            tbl_rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                raw = lines[i].strip().strip("|")
                cols = [c.strip() for c in raw.split("|")]
                # Skip alignment separator row
                if all(re.match(r'^:?-{2,}:?$', c) for c in cols):
                    i += 1
                    continue
                tbl_rows.append(cols)
                i += 1
            body.append(table_xml(tbl_rows))
            continue

        # Headings
        if stripped.startswith("# "):
            body.append(paragraph_xml(run_xml(stripped[2:], bold=True, color="0F172A", size=34), space_before=80, space_after=160, line=280))
        elif stripped.startswith("## "):
            body.append(paragraph_xml(run_xml(stripped[3:], bold=True, color="0369A1", size=26), space_before=240, space_after=100, line=260))
        elif stripped.startswith("### "):
            body.append(paragraph_xml(run_xml(stripped[4:], bold=True, color="1E293B", size=22), space_before=160, space_after=80, line=240))
        elif stripped.startswith("> "):
            body.append(
                paragraph_xml(
                    inline_runs(stripped[2:], base_size=19, base_color="334155"),
                    space_before=80,
                    space_after=120,
                    line=240,
                    shading="F0F9FF",
                    border_left="0284C7",
                    indent_left=200,
                )
            )
        elif stripped.startswith("- ") or re.match(r'^\d+\.\s+', stripped):
            bullet_text = re.sub(r'^(-\s+|\d+\.\s+)', '', stripped)
            prefix = "•  " if stripped.startswith("- ") else stripped[:stripped.find(".") + 1] + "  "
            body.append(
                paragraph_xml(
                    run_xml(prefix, bold=True, color="0284C7", size=20) + inline_runs(bullet_text, base_size=20),
                    space_before=30,
                    space_after=50,
                    line=245,
                    indent_left=280,
                )
            )
        else:
            body.append(paragraph_xml(inline_runs(stripped, base_size=20), space_before=40, space_after=90, line=255))

        i += 1
    return "".join(body)

def write_docx(md_path, docx_path, title="Technical Report"):
    with open(md_path, "r", encoding="utf-8") as f:
        md_text = f.read()

    doc_body = md_to_body_xml(md_text)
    document_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        '<w:body>'
        f'{doc_body}'
        '<w:sectPr>'
        '<w:pgSz w:w="11906" w:h="16838"/>'
        '<w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="540" w:footer="540" w:gutter="0"/>'
        '</w:sectPr>'
        '</w:body></w:document>'
    )

    content_types = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
        '</Types>'
    )

    rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
        '</Relationships>'
    )

    with zipfile.ZipFile(docx_path, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", content_types)
        zf.writestr("_rels/.rels", rels)
        zf.writestr("word/document.xml", document_xml.encode("utf-8"))

    print(f"Created {docx_path} ({os.path.getsize(docx_path):,} bytes)")

if __name__ == "__main__":
    base = r"c:\Users\Alibek\Desktop\maga"
    write_docx(
        os.path.join(base, "assignment-2", "docs", "Technical_Report_Assignment_2.md"),
        os.path.join(base, "Technical_Report_Assignment_2.docx"),
        "Assignment 2 Technical Report (EN)",
    )
    write_docx(
        os.path.join(base, "assignment-2", "docs", "Technical_Report_Assignment_2_RU.md"),
        os.path.join(base, "Technical_Report_Assignment_2_RU.docx"),
        "Assignment 2 Technical Report (RU)",
    )
