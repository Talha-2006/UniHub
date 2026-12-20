# UniHub

UniHub is a weekly assignment tracker for the square top half of a vertical monitor. It runs offline as a Windows app or a standalone web page. Your board stays on your device. No account or backend is required.

## Windows desktop app

Double-click `src-tauri/target/release/unihub.exe` after building, or run the setup EXE under `src-tauri/target/release/bundle/nsis/` to install UniHub. The app contains the frontend and uses Microsoft Edge WebView2. You can close the terminal and run the app without a development server.

**Moving from the browser?** Choose **assignments.csv → Download CSV** in your existing board, then **assignments.csv → Import CSV** in the desktop app. Review the confirmation before replacing the desktop board. The two copies are independent.

To build from a checkout, install Node.js 24 with npm and the [Tauri prerequisites for Windows](https://v2.tauri.app/start/prerequisites/) including Rust (stable MSVC), Microsoft C++ Build Tools with the **Desktop development with C++** workload and Windows SDK, and WebView2. Open a new terminal in the project folder and run

```sh
npm ci
npm run tauri build
```

The first build downloads and compiles Rust dependencies. For later builds, close UniHub and run `npm run tauri build` again. To skip the installer, use `npm run tauri build -- --no-bundle`.

## Standalone web page

If you already have the built site, open `dist/index.html` in Chrome or Edge. All scripts, styles, icons and fonts are bundled in that one file.

To build it from a checkout, use Node.js 24 and npm.

```sh
npm ci
npm run build
```

## Using the board

The first week includes example assignments. Choose **assignments.csv → Remove examples** to clear them. Examples you edited are kept.

- Use **New assignment** or the **+** on a day to add a deadline. The week starts on Monday and uses local dates and times.
- Select an assignment to edit its title, date, time, severity, status or notes. Clear the time for an all-day deadline.
- Click a status directly on a card to switch between **To do**, **In progress** and **Complete**.
- Filter by status or by **Weekly**, **Assignment** and **Assessment**. Weekly is a severity label and does not create recurring tasks. Progress counts the whole week, including hidden cards.

## Classes

Open **Classes** in the header or **Manage classes** in the assignment editor to add, edit, hide or show a class. Choose an icon and a preset or custom color. Use the pencil to update the badge on all linked assignments. Select a class on an assignment or leave it as **No class**. Renaming updates the label on every linked assignment.

At the end of a semester, choose **Hide**. New assignments no longer offer that class, while existing assignments keep their class even when you edit them. Choose **Show** to make it available again.

## Where assignments are saved

UniHub saves all weeks in `assignments.csv` in the desktop app's WebView2 profile or the current browser profile. It uses the origin-private file system where available and falls back to IndexedDB. The desktop release, development URL and offline HTML file have separate storage. Clearing app or site data can erase the board.

Use the file menu to keep a separate copy.

- **Download CSV** saves a snapshot of all weeks.
- **Auto-save to disk** writes a second copy to a file you select when the file picker is supported. It updates while UniHub stays open. Reconnect after closing or reloading. If you edited the file elsewhere, import those changes before connecting it again.
- **Import CSV** checks the file and asks before replacing the whole board. Disconnect the auto-saved copy first if one is active.

The CSV has a header row with `id,title,dueDate,dueTime,severity,status,notes,classId,className,classHidden,classColor,classIcon`. Assignment rows can reference a class by `classId`. Separate rows at the end use only the last five columns to store each class, including unused and hidden classes. Keep these rows when importing. Class colors use #RRGGBB. Older files still load, with a blue book for classes without a custom badge. Dates use `YYYY-MM-DD` and times use 24-hour `HH:MM`. Assignment IDs, times and notes are optional on import. CSV files are ignored by Git.

## Development

- `npm run tauri dev` starts Vite and opens the desktop app in development mode.
- `npm run dev` starts Vite alone. Both commands use port 5173, so run one at a time.
- `npm test` checks date handling and CSV round-trips.
- `npm run test:ui` builds the standalone page and runs the browser tests using an installed copy of Chrome.
