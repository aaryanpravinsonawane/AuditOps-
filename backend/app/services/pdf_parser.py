from dataclasses import dataclass
import pymupdf as fitz  # PyMuPDF


IMAGE_MIME_TYPES = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
}

MIN_TEXT_LENGTH = 20


@dataclass
class ParsedDocument:
    text: str
    is_scanned_or_image: bool
    mime_type: str
    raw_bytes: bytes
    page_count: int = 1


def _detect_extension(filename: str) -> str:
    lower = (filename or "").lower()
    for ext in (".pdf", ".png", ".jpg", ".jpeg", ".webp"):
        if lower.endswith(ext):
            return ext
    return ""


def parse_document(file_bytes: bytes, filename: str, content_type: str = "") -> ParsedDocument:
    """Extract text via PyMuPDF for digital PDFs; flag scanned PDFs/images for Gemini multimodal."""
    if not file_bytes:
        raise ValueError("Uploaded file is empty.")

    ext = _detect_extension(filename)
    ct = (content_type or "").lower()

    # Handle images directly with multimodal Gemini
    if ext in IMAGE_MIME_TYPES or ct.startswith("image/"):
        mime = IMAGE_MIME_TYPES.get(ext, ct if ct.startswith("image/") else "image/png")
        return ParsedDocument(
            text="",
            is_scanned_or_image=True,
            mime_type=mime,
            raw_bytes=file_bytes,
            page_count=1,
        )

    # Parse PDF with PyMuPDF
    if ext == ".pdf" or ct == "application/pdf":
        try:
            doc = fitz.open(stream=file_bytes, filetype="pdf")
        except Exception as exc:
            raise ValueError(f"Could not open PDF document: {exc}") from exc

        try:
            pages_text: list[str] = []
            for page in doc:
                pages_text.append(page.get_text("text") or "")
            page_count = len(doc)
        finally:
            doc.close()

        combined = "\n".join(pages_text).strip()
        is_scanned = len("".join(combined.split())) < MIN_TEXT_LENGTH

        return ParsedDocument(
            text="" if is_scanned else combined,
            is_scanned_or_image=is_scanned,
            mime_type="application/pdf",
            raw_bytes=file_bytes,
            page_count=max(page_count, 1),
        )

    raise ValueError(
        "Unsupported file format. Please upload a PDF, PNG, JPG, JPEG, or WEBP invoice."
    )
