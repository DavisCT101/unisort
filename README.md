# UNISORT

A simple website that helps students find their own timetable inside the big university PDFs.

**Features**
- **Exam timetable:** filter by level (undergraduate or postgraduate), programme, year/semester, day, or search by unit name, code or venue. Click a column heading to sort.
- **Class timetable:** filter by level (undergraduate or postgraduate), programme and year, group (A/B/C), day, unit, venue or lecturer.
- **Education students:** Search for your programme and year (and pick your group, if there is one), tick the subjects you teach, and get one combined weekly class timetable, or switch to Exams to see the exams for the same units. Clashes are highlighted. You can print it or save it as a PDF.
- **Past papers:** a button in the header opens the Google Drive past papers folder.
- **Admin page:** upload timetable PDFs and the site updates itself. No manual JSON conversion.

## Project files

| File | Purpose |
|---|---|
| `index.html`, `app.js` | The student-facing site (no server, runs in the browser) |
| `admin.html` | Admin page for uploading timetable PDFs to GitHub |
| `convert.py` | Reads the PDFs and writes the JSON data files |
| `.github/workflows/convert.yml` | GitHub Action that runs `convert.py` when a PDF is uploaded |
| `uploads/exams/`, `uploads/teaching/` | The source PDFs |
| `exams_data.json`, `teaching_data.json` | Generated data the site reads |
| `logo.png` | Logo and favicon |

## Run it locally

The site loads JSON with `fetch`, so it must be served (double-clicking `index.html` will not work).

```
python -m http.server 8000
```

Open http://localhost:8000 (admin page: http://localhost:8000/admin.html).

## Publish it

1. Push this whole folder to a GitHub repository (include the hidden `.github` folder).
2. Settings > Pages: publish from the `main` branch.
3. Settings > Actions > General > Workflow permissions: choose **Read and write permissions**.

## Update the timetables (admin)

1. Create a fine-grained GitHub token for this repository with **Contents: Read and write** and **Actions: Read**.
2. Open `admin.html` on your live site. The first time, create your admin account (name, username, password). The account is stored in that browser.
3. Go to **Settings**, enter `owner/repo`, the branch (`main`) and the token, then press **Test connection**.
4. Open **Exam timetables** or **Teaching timetables**, choose the PDF(s) and press **Add to changes**. For a full replacement tick "Replace the whole timetable". For exams, choose the **Level** (undergraduate or postgraduate) for each upload, so add the two PDFs one after the other. "Replace" only removes PDFs of the level you chose, so replacing one level never deletes the other.
5. Press **Publish to website** in the bar at the top. The PDFs go to GitHub, an Action runs `convert.py`, and the dashboard shows the conversion status. The site updates in about a minute.

## How the conversion works

- **Exams:** `convert.py` reads the table in each PDF page. Each row holds up to four time slots, which it splits into one record per exam (day, date, time, programme, year, unit code, unit name, venue, number of students). Day labels are merged cells in the PDF, so they are recovered from the first column.
- **Teaching:** each line is read as day, time, unit code, unit name, venue and lecturer. Headings above the lines give the programme, year, group and (for Education) the teaching subject.

- **Level:** every record gets a `level` of Undergraduate or Postgraduate. Exams use the PDF it came from (title or file name containing "postgraduate"); any programme named Master, MSc, MBA, MTec, PhD or PGDE is always Postgraduate, even inside an undergraduate PDF. Teaching uses the programme name. The website also works out the level itself if an older JSON file does not have it.

## Limits

- Only PDFs are supported (no XML yet).
- The converter is written for the current university layouts. If a new PDF has a different layout and the results look wrong, `convert.py` needs adjusting.
- Some teaching rows may have a blank venue when the PDF wraps a unit name across lines. Check a few programmes after each upload.
- The builder combines subjects within one programme and year.
