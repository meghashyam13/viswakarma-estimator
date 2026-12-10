# Viswakarma — Plan to Estimate

A standalone browser quotation tool for GitHub Pages. No API key, AI service or backend server is required. This is a web companion to the Android billing app, not an Android APK update. It uses the same CalculatorUtils formulas and default rates from the supplied source.

## Publish on GitHub Pages
1. Create a GitHub repository, for example `viswakarma-estimator`.
2. Extract this ZIP. Upload the files **inside** the extracted folder to the repository root. `index.html`, `app.js`, `style.css` and `calculator.js` must be at the root, not inside another folder.
3. The simplest deployment: open repository **Settings → Pages**. Under **Build and deployment**, select **Deploy from a branch**, select **main** and **/(root)**, then Save.
4. Wait for GitHub to display the published URL in Settings → Pages. Open it on your phone and desktop.

An optional `.github/workflows/pages.yml` is included if you prefer GitHub Actions: upload that hidden directory too and select **GitHub Actions** in Pages settings instead. Choose one deployment method.

Do not upload real client plans or saved estimate JSON files to a public repository. Visitors select those files locally in the browser tool.

## Workflow
- Select a clear PDF or image (20 MB maximum).
- PDFs support page navigation; read each relevant page separately.
- Click **Read this page**. PDF text is extracted first; image/scanned-page text uses Tesseract OCR.
- Review extracted text and detected dimensions. Explicit ft, feet, inches, mm, cm and m units are converted to decimal feet. Unlabeled numbers are not assigned an assumed unit. Fractional or unusual notation may need manual correction.
- Select a dimension and click **Apply selected** next to the appropriate cabinetry input. A room dimension is not necessarily a cabinet run. Cabinetry is not identified automatically.
- Add Kitchen, MBR, CBR, GBR, TV Unit or Paneling items. Enter missing measurements manually, set ceiling height and rates, and record assumptions.
- Confirm review, then **Print / Save PDF** using the browser print dialog.
- **Save project file** downloads a JSON estimate. **Open project** restores it. Source plan files are not embedded. Refreshing clears the workspace, so save first.

## Original pricing formulas
- Kitchen: `(base × 3 + wall × 2 + loft × 2) × kitchen rate`
- Bedroom wardrobe and dressing: `(wardrobe width × ceiling height + dressing width) × box rate`
- TV base: `width × 1 × box rate`
- Paneling: `width × ceiling height × paneling rate`

Box Making defaults: kitchen ₹1,400/sq ft; box ₹1,300/sq ft; paneling ₹900/sq ft; ceiling 10 ft. Framing defaults: kitchen ₹1,000, box ₹900, paneling ₹900. Rates remain editable. Ceiling height is a project input, not detected from the plan. No markup, contingency or tax is automatically added.

## Limits and privacy
This is assisted text recognition, not a vision AI floor-plan interpreter. Missing scope is excluded. It cannot reliably determine furniture layouts, hidden cabinetry, elevations, quantities from an unfurnished plan, or dimension meaning. OCR can confuse digits, punctuation and units; check against the drawing. The quotation is rough and requires site verification.

Files are read locally. PDF.js and Tesseract.js (including its worker, WASM and English language data) download from public CDNs; first-use reading requires internet. Manual estimating works without these libraries after the app itself has loaded. No plan-upload endpoint, database, lead delivery or client account system is included. This is not a fully offline bundled app.

## Validation
`node --test calculator.test.cjs`

Six tests cover original pricing for all six item types, unit conversions, unlabeled dimensions, invalid inputs and excluded missing quantities. JavaScript syntax checks pass. Browser interaction verified dimension text → selected values → kitchen base 10 ft, wall 8 ft, loft 8 ft → ₹86,800, with print enabled after confirmation. Real file OCR, PDF rendering and mobile-device performance require testing with your sample plans after publishing. OCR/CDN availability can depend on network conditions.

Reader update: scans images at 0°, 90°, 180° and 270° with enlarged labels, supports architectural hyphens/curly quotes and includes loading timeouts. Verified the supplied rotated floor-plan JPEG: the original produced no dimensions, the update produced five candidates including 10 ft 8 in and 12 ft. Some labels remain missing or misread; all candidates require manual verification. No client plan is included in the repository.

Libraries: https://mozilla.github.io/pdf.js/ and https://github.com/naptha/tesseract.js

## Quotation to material schedule

Open `materials/` from the home page. Import a text-based cabinetry quotation PDF, review the inferred rooms, depths, construction types and finished ends, then choose **Calculate sheets** and **Download PDF**. The room subtotals allow shared offcuts inside each room. The PDF ends with separate project totals for 18 mm and 6 mm plywood and both laminates.

The importer accepts width × height rows, separate measurement columns, and pasted quotation text. It preserves cabinet lines with missing dimensions for review; area-only rows need both width and height before calculating.

The calculation is preliminary and uses 4 × 8 ft sheets, a 3 mm cut width and the full 8 ft sheet length for tall parts. Check profile fronts, cabinet construction, depth, grain and finishing allowances before ordering. PDF.js loads from a pinned CDN; quotation files are read locally. Scanned quotations can be entered manually in this version. A quotation or generated customer report should not be committed to this repository.

To run locally, serve the repository directory over HTTP, for example `python -m http.server 8000`, and visit `http://localhost:8000/materials/`.
