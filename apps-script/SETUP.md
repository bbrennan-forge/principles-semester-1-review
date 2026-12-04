# Student progress dashboard: setup (about 5 minutes)

Students' progress is saved to a Google Sheet in your account. The dashboard is a page that only your Google account can open.

## 1. Make the Sheet and script
1. Create a new Google Sheet (for example "Semester 1 Review Progress").
2. In the Sheet, open **Extensions > Apps Script**.
3. Replace everything in `Code.gs` with the contents of [`Code.gs`](Code.gs).
4. Click **+** next to Files > **HTML**, name it `Dashboard` (exactly), and paste in [`Dashboard.html`](Dashboard.html).
5. Click **Save**.

## 2. Deploy it
1. Click **Deploy > New deployment**. Under the gear, choose **Web app**.
2. Set **Execute as: Me** and **Who has access: Anyone**.
   - "Anyone" lets student pages send progress without signing in. The dashboard still checks that the person opening it is you.
   - If your school only allows "Anyone within cdspatriots.org", pick that. Students then need to be signed in to their school Google account in the browser they use.
3. Click **Deploy** and approve the permissions (Google warns you because the script is new and unverified. Choose Advanced > Go to project).
4. Copy the **Web app URL** (it ends in `/exec`).

## 3. Connect the lab
Paste the URL into `PROGRESS_URL` at the top of `tracker.js` and push. Until then, the lab doesn't collect anything and doesn't ask for names.

## Using it
- **Dashboard:** open the `/exec` URL while signed in as you. Bookmark it. It refreshes every minute.
- **Raw data:** the `Progress` tab in the Sheet, one row per student device.
- **Remove a test or duplicate row:** open the student's detail and click "Remove this student".
- **If you change the code later:** use Deploy > Manage deployments > edit > Version: New version, so the URL stays the same.

## Good to know
- Names are typed by students, so a student could type someone else's name. A student on two devices shows up as two rows.
- Progress is sent a few seconds after each action and when the tab is closed.
- The `/exec` URL is in the public page source, so someone could send junk rows. Remove them from the dashboard.
