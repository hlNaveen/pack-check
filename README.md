# Pack Check

Catch barcode, variant and sticker-fit mistakes before sending packing artwork to print.

**[Try the live demo](https://pack-check-amplify.amplify.app/)** and choose **Load synthetic example**. The sample deliberately contains five findings affecting 175 units across three order variants. No real orders or customer data are included.

## Run it locally

Open `public/index.html` in a modern browser. No install, account or server is needed. Choose the three supplied CSVs in `examples/` and click **Run check**, or load the built-in example. Selected files are processed in the tab; the application does not send or store their contents.

| File | Required columns |
| --- | --- |
| Order lines | style, color, size, sleeve, units |
| Barcode sticker specs | style, color, size, sleeve, width, height, unit, barcode |
| Hang tag specs | style, color, size, sleeve, width, height, unit, barcode |

Pack Check matches exact variant codes and preserves their case. It reports missing or duplicate specifications, GTIN format and check-digit errors, reuse across variants, and stickers too wide or too tall for the corresponding hang tag. It compares explicit mm, cm and in units without guessing missing values or assuming rotation. Reports identify the physical CSV line and avoid counting the same order variant twice. A clean report is not artwork approval.

## Test and deploy

Run `node --test checker.test.cjs ui.test.cjs`. The UI tests exercise the exact hosted HTML with an emulated DOM. They do not substitute for a native browser or file-picker test.

The public demo is hosted on AWS Amplify Gen 3 as a prebuilt static app. The AWS Agent Toolkit's `aws-amplify` skill was used to initialize the frontend-only Amplify project; the deployed ZIP contains the contents of `public/` at its root. No database or authentication is needed.

MIT licensed. See [LICENSE](LICENSE).
