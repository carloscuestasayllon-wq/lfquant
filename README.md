# LFQuant — Lateral Flow Image Quantification

**Version:** 0.1.6 (research prototype; not analytically validated)
 
The results table uses centered headings and values; missing concentrations are shown as a dash.

LFQuant is a dependency-free browser tool for quantifying lateral-flow strip images from pixel data. It supports colorimetric and other dark-on-light readouts, including test (T) and control (C) bands. It was designed with AI-assisted software development; its measurements use deterministic code, not generative AI estimates.

**Current public demo:** https://lfquant.breezyhen65536.chatgpt.site

## Quick start
Open `index.html` in a recent browser or serve these files from a static web host. No API key, account, external JavaScript, or build step is needed. The clipboard action may require HTTPS; a text-file fallback is included. English is the default language; Spanish, Portuguese, Italian, French and Simplified Chinese are available from the language selector. The Instructions dialog contains a dismissible five-step illustrated guide. Individual images can be removed with the × button, with a confirmation before removing saved strips.

1. Upload a PNG, JPEG or WebP of one or more strips (up to 25 megapixels per image).
2. Select the first strip; record its group, concentration, units and replicate identifier as appropriate.
3. Draw T and C regions at their expected positions, including invisible bands. Alternatively draw the strip region, choose flow direction, request suggested T/C positions and inspect or adjust them manually.
4. Use the zoom buttons or slider to magnify the image up to 800% of its fitted size. Pan or scroll to navigate; select a line/background tool to draw again. ROI coordinates and measurements always reference the original image resolution. Fit restores the full image.
5. Automatic background outlines appear only when both T and C are marked. They can be hidden or overridden by manually drawn regions. Use consistent region geometry and acquisition settings. Undo reverses the last ROI change.
6. Select grayscale or a fixed RGB channel, and integrated intensity (default) or mean. Record the choice.
7. Choose Save strip or Save & next to confirm the regions and move to the next strip. Saved regions are locked until Edit strip is selected. Repeat for each strip.
8. Choose Analyze saved strips to review the saved measurements and QC flags. Export measurements as XLSX or CSV and the full-resolution annotated image showing the saved regions. Save session creates a local JSON file with images, settings and regions, which can be reopened later.

## Batch ROI placement and reusable templates (v0.1.6)
Open **Batch ROI selection** after drawing T and C on a first unsaved strip. Enter 2–60 strips (including the reference) and choose **Place all ROIs**. Click the center of T in the last strip. LFQuant translates the first strip's rectangles at uniformly spaced offsets; it preserves each ROI's integer pixel dimensions, the relative T/C positions and any manually drawn background regions. This is placement geometry, not automatic band recognition. Inspect every projected ROI, particularly when strips are unevenly spaced, rotated or tilted. In **Move ROIs** mode, drag a draft rectangle; its width and height stay constant. A linked manual background moves with its T or C. Automatic backgrounds are recomputed. Use **Lock T/C size** to reuse the first line's dimensions when manually marking the center of the other line. Undo individual moves or use Undo batch to remove the last unsaved generated batch. **Save all strips** confirms all marked drafts atomically; overlapping or invalid regions block the entire save. An empty trailing draft is ignored. QC warnings still require review.
 
**Save ROI template** exports only geometry, direction and image dimensions, not sample metadata or experimental pixels. **Load ROI template** requires an image with identical pixel dimensions and no existing regions. Inspect and reposition all imported rectangles before saving. Templates do not rescale coordinates or perform image registration.

## Optional blank correction
Mark appropriate experimental blank samples with **Use as blank**, save those strips, and give them the exact same group name and concentration unit as the relevant samples. Select **Subtract blank (T, C, T+C)** in the results. Each signal is corrected by subtracting the arithmetic mean of corresponding signals from valid saved blanks (same name/unit and synthetic/experimental class). A missing matched baseline yields missing delta values, not zero or raw values. **T/C is always the original ratio of background-corrected T and C**, never a ratio of blank-subtracted values. Negative values are retained. The selected-sample readout remains local-background corrected; the toggle affects the results, plots, summary and Prism exports. CSV/XLSX Measurements always retain raw local-background-corrected values plus separate blank means, replicate count and delta values. The audit JSON identifies baseline constituents, and session JSON preserves blank identity and the selected correction mode. Single-blank and flagged-blank warnings require review. Blank correction is not a substitute for an independent calibration; corrected values share the uncertainty of the baseline.

## Measurement model
For a dark-on-light band, inverted intensity is I = 255 - G, where G is round(0.299R + 0.587G + 0.114B), or one selected RGB channel. With a local area-weighted background mean B, the corrected mean is mean(I_ROI) - B, and the integrated signal is N times this mean (N is the number of pixels in the ROI). Negative signals are retained.

The software reports T, C, T+C and T/C. The ratio is omitted for overlapping or missing regions and when the corrected mean for C is at or below the user-specified threshold (default 1 a.u., provisional). Integrated values depend on area, resolution, brightness and acquisition settings. The suggested line detector is heuristic, and does not reliably identify faint, absent or irregular bands without review. The sums and ratios do not by themselves establish nanoparticle functionalization, analyte concentrations or binding activity. For identical sequential streptavidin capture lines, T+C can be evaluated experimentally as a proxy for cumulative retained signal, while T and T/C provide distinct readouts.

## Reproducibility and validation
Run `node test.mjs` to check a synthetic known-pixel example: T=800, C=400, T+C=1200 and T/C=2. This tests deterministic calculation and workbook generation, not analytical performance. The illustrated instructions contain schematic images, not experimental data. The synthetic calculation tests remain available.

Before citing analytical performance: compare paired matched ROIs and intensity settings against ImageJ/Fiji; include blanks, weak and saturated signals, different devices and lighting, independent conjugation batches, technical replicates and interoperator ROI placement. Report precision and agreement (e.g. Deming regression and Bland–Altman analysis), calibrated range and limitations. Assess the suitability of all three readouts separately.

## Data handling
Images are decoded and processed locally in browser memory. LFQuant does not transmit uploaded images or measurements to a server. Sessions are not automatically saved across refreshes. Save session downloads an explicit local JSON file containing decoded images encoded as PNG, ROI coordinates and analysis settings; Open session restores it. Session files contain experimental images, so store them securely. Audit JSON files contain filenames, ROI coordinates, settings, and measurements but do not contain the original images. Retain the original source images independently; session PNGs are not byte-identical copies of the input files. Do not mix synthetic and experimental samples under the same group in a formal analysis.

## Citation and release
See `CITATION.cff` and `.zenodo.json` for proposed citation metadata. Confirm software contributors and rights before a formal archival release, and replace the DOI field only after a real DOI is issued. Suggested release tag: `v0.1.6`.

Research use only; not for diagnostic or clinical decisions.

## Analysis and export for GraphPad Prism (v0.1.6)
Assign the same sample/group name and unit to all strips in an experimental series, with the nominal concentration and the replicate identifier set for each strip. Select a series and the signal T, C, T+C or T/C. Synthetic and experimental images are handled separately by this exporter.

* **Column table (.txt):** tab-delimited, one concentration per column, individual replicate values in rows. Import into a Prism Column data table for bar/individual-value graphs and sample SD.
* **XY table (.txt):** tab-delimited, untransformed numeric concentrations in X, individual observations in Y subcolumns. Create an XY table in Prism with sufficient replicate subcolumns and import or paste the numeric rows (skip the header row if needed). In Prism select nonlinear regression, concentration vs response, variable slope (4PL), choosing increasing/decreasing as appropriate. Do not select log(concentration) vs response without transforming X first. Use a linear concentration model with an appropriate treatment of zero.
* **Preview columns:** individual values and means ± sample SD; SD is unavailable when n=1.
* **Preview 4PL fit:** unweighted least-squares fit to the individual replicate observations, with 4 parameters; no confidence intervals or automated concentration inference. At fixed EC50 and Hill magnitude, the asymptotes are estimated by linear least squares, then a coarse grid and bounded pattern search choose EC50 and Hill. Hill magnitude is restricted to [0.05, 30]; log EC50 search bounds extend two observed log spans beyond the positive range. X=0 is treated as the low-concentration asymptote and displayed separately from the logarithmic positive-X axis. Increasing and decreasing response curves are supported. Minimum 5 distinct concentrations and 4 positive levels. QC warnings remain included, so inspect flags before fitting. Missing/invalid regions and nonnumeric/negative concentrations are not included. Ratio requires C corrected mean above the threshold. Compare against Prism with the same model, unweighted individual observations and matching exclusions; this illustrative implementation is not validated against Prism and must not be used to establish clinical or analytical performance.

The descriptive plot and both Prism previews can be exported as true editable SVG or 3× raster PNG, using the same plot drawing commands as the on-screen graph. The 4PL SVG includes fitting details in its description. The tests cover exact synthetic increasing and decreasing 4PL curves and the arrangements of tabular data, not agreement with Prism or experimental performance. Tests also cover ROI undo, saved-only analysis, atomic save validation, duplicate-selection protection, batch geometry, fixed-size moves, template dimensions, blank correction and vector output. The web application does not open or control GraphPad Prism directly. Use Prism's File > Import on the exported text table. 
