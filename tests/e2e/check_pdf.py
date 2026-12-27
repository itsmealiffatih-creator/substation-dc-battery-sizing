"""Verify the downloaded PDF text layer and render the UPS results page."""
from pathlib import Path
import sys
import fitz

path = Path(sys.argv[1])
with fitz.open(path) as dossier:
    assert len(dossier) >= 2
    for page in dossier:
        text = " ".join(page.get_text().split())
        if "Minimum inverter rating" in text and "22.00 kVA" in text:
            assert "210.64 A" in text
            page.get_pixmap().save(path.with_name("ups-pdf-page.png"))
            break
    else:
        raise AssertionError("UPS results missing from the generated dossier")
