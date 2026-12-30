"""PDF and CSV exports of the monthly complaint report (ReportLab)."""
import csv
import io
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

NAVY = colors.HexColor("#0B1736")
BLUE = colors.HexColor("#2563EB")


def _table(data, col_widths=None):
    t = Table(data, colWidths=col_widths, repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F1F5F9")]),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#CBD5E1")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return t


def build_pdf(report: dict, campus_name: str) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=1.6 * cm, rightMargin=1.6 * cm,
                            topMargin=1.5 * cm, bottomMargin=1.5 * cm,
                            title=f"CampusFix AI Report {report['label']}")
    styles = getSampleStyleSheet()
    h1 = ParagraphStyle("h1", parent=styles["Title"], textColor=NAVY, fontSize=20)
    h2 = ParagraphStyle("h2", parent=styles["Heading2"], textColor=BLUE, spaceBefore=10)
    small = ParagraphStyle("small", parent=styles["Normal"], fontSize=8.5)
    s = report["summary"]

    story = [
        Paragraph("CampusFix AI - Monthly Complaint Report", h1),
        Paragraph(f"{escape(campus_name)} &nbsp;|&nbsp; Period: <b>{report['label']}</b>", styles["Normal"]),
        Spacer(1, 10),
        Paragraph("Summary", h2),
        _table([
            ["Total", "Resolved", "Pending", "Critical", "Avg. resolution (h)", "Avg. rating"],
            [s["total"], s["resolved"], s["pending"], s["critical"],
             s["avg_resolution_hours"] if s["avg_resolution_hours"] is not None else "-",
             f"{s['avg_rating']}/5" if s["avg_rating"] is not None else "-"],
        ]),
        Paragraph("Complaints by category", h2),
        _table([["Category", "Complaints"]] + [[r["name"], r["count"]] for r in report["by_category"]]
               if report["by_category"] else [["Category", "Complaints"], ["No complaints", 0]],
               col_widths=[9 * cm, 4 * cm]),
        Paragraph("Department performance", h2),
        _table([["Department", "Assigned", "Resolved", "Pending", "Avg. hours", "Rating"]] +
               [[d["name"], d["total"], d["resolved"], d["pending"],
                 d["avg_resolution_hours"] if d["avg_resolution_hours"] is not None else "-",
                 d["avg_rating"] if d["avg_rating"] is not None else "-"]
                for d in report["departments"]]),
        Paragraph("Complaint list", h2),
    ]
    rows = [["Tracking ID", "Title", "Category", "Priority", "Status", "Location"]]
    for c in report["complaints"]:
        rows.append([c["tracking_id"], Paragraph(escape(c["title"]), small), c["category"], c["priority"],
                     c["status"], Paragraph(escape(c["location_name"]), small)])
    if len(rows) == 1:
        rows.append(["-", "No complaints this month", "", "", "", ""])
    story.append(_table(rows, col_widths=[2.6 * cm, 5.2 * cm, 3 * cm, 1.8 * cm, 2.2 * cm, 3 * cm]))
    story.append(Spacer(1, 12))
    story.append(Paragraph("Category and priority values may include AI predictions that were not "
                           "yet verified by an administrator.", small))
    doc.build(story)
    return buf.getvalue()


def build_csv(report: dict) -> str:
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["Tracking ID", "Title", "Category", "Category verified", "Priority",
                     "Priority verified", "Status", "Location", "Department", "Created (UTC)",
                     "Resolved (UTC)", "Rating", "Me too votes"])
    for c in report["complaints"]:
        writer.writerow([c["tracking_id"], c["title"], c["category"], c["category_verified"],
                         c["priority"], c["priority_verified"], c["status"], c["location_name"],
                         c["department"] or "", c["created_at"], c["resolved_at"] or "",
                         c["rating"] or "", c["upvotes"]])
    return out.getvalue()
