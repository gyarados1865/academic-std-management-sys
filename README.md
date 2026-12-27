<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
  <img src="docs/logo-light.svg" width="150" alt="School Management System logo: a stack of books, a globe and an open book inside a ring">
</picture>

# SMS

SMS is a school management system for attendance, results and student records. There is a website, an Android app and a REST API, and all three share the same accounts and data.

It has three separate portals. Teachers keep registers and marksheets, students see their own attendance and results, and admins decide who gets in.

**[Open the site](https://academic-std-management-sys.vercel.app)** or read the [API documentation](https://academic-std-management-sys.vercel.app/api/docs/).

![The main page, with a photograph of a class where each student can be marked present, late or absent](docs/landing.jpg)

<p>
  <img src="docs/overview.jpg" width="49%" alt="The teacher portal: attendance by week, students below the minimum, and the classes not marked today">
  <img src="docs/attendance.jpg" width="49%" alt="The attendance register, with a column for each class and today's marks highlighted">
</p>
<p>
  <img src="docs/student.jpg" width="49%" alt="The student portal: their own attendance, classes, marks and latest results">
  <img src="docs/admin.jpg" width="49%" alt="The admin portal: an account waiting for approval, and totals for the week">
</p>
<p>
  <img src="docs/sign-in.jpg" width="49%" alt="The sign-in page, where you choose the student, teacher or admin portal">
  <img src="docs/cards.jpg" width="49%" alt="Student cards with photo, name, roll number, phone and address, in the dark theme">
</p>
<p>
  <img src="docs/app-overview.jpg" width="24%" alt="The teacher portal in the app">
  <img src="docs/app-attendance.jpg" width="24%" alt="Marking attendance in the app">
  <img src="docs/app-student.jpg" width="24%" alt="The student portal in the app">
  <img src="docs/app-cards.jpg" width="24%" alt="Student cards in the app, in the dark theme">
</p>

## What it does

**Teachers**

- **Attendance.** Mark a whole class on one page, with the last classes beside it. On a keyboard, press P, L or A.
- **Results.** Type marks down a sheet and see each grade as you go.
- **Analytics.** Attendance over time and by subject, grades, averages, and who is below your minimum. Filter by period, department and subject. Every chart also has a table view.
- **Records.** Students, teachers, departments, courses, semesters, subjects and enrollments, with search, filters, sorting and paging. Each teacher has a private workspace and can download everything in it.
- **Requests.** Students can ask to join a class. Accept and they are added to your records and enrolled.

**Students**

- See your own attendance and results from every teacher who has your email address in their records.
- See how many classes you can still miss, or have to attend, to stay above the minimum.
- Find a teacher's class and ask to join it.

**Admins**

- Approve or turn down new student and teacher accounts. Nobody gets in before that.
- Suspend, restore or delete accounts, and see how the site is used. Admins see totals only and can't open anyone's records.

**Everyone**

- **Cards.** Student and teacher cards with a picture, full name, roll number or employee ID, phone number and address. Print them at the size of a bank card, eight to a page, download them as pictures, or share them from the app.
- **Profile picture.** Add one from your computer, your phone's gallery or its camera.
- **Notifications.** Approvals, class requests, attendance and new results, on the website and in the app.
- **Your account.** Sign in with a password or an emailed code, reset your password, change your email address, sign out other devices, or delete everything.

The website and the app have light and dark themes. A new teacher account can load an example term to look around.

## How it's built

| Folder | What's inside |
|---|---|
| `server/` | The API: Node.js, Express 5, Prisma 7 and PostgreSQL. Better Auth handles accounts and Joi checks input |
| `web/` | The website: React 19, Vite, Tailwind CSS 4 and TanStack Query |
| `mobile/` | The app: Expo, Expo Router and React Native, with native screens throughout |
| `shared/` | Types, forms, wording and calculations used by both the website and the app |
| `api/` | Runs the API as a Vercel function |

The website and API run on Vercel in Singapore, next to the Neon database. The app is built and updated with EAS.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer. There is nothing to configure: a local PostgreSQL database starts by itself.

```bash
git clone https://github.com/gyarados1865/academic-std-management-sys.git
cd academic-std-management-sys
npm run install:all
npm run dev
```

Open http://localhost:5173 and sign up as `admin@example.test` first: that address becomes the admin, who approves the other accounts you make. No real emails are sent locally, so the 6-digit codes appear in the terminal.

Run the tests with `npm test`. They use a real PostgreSQL database that is created for the run and thrown away afterwards.

### The app

```bash
cd mobile
npm start
```

Without any settings the app talks to the live site. To use your own computer instead, create `mobile/.env` with your computer's address on your network:

```
EXPO_PUBLIC_API_URL=http://192.168.1.20:5000
```

## Put it online

1. Create a database on [Neon](https://neon.tech) and a project on [Vercel](https://vercel.com).
2. Copy `server/.env.example` to `server/.env` and fill it in. The file explains where each value comes from.
3. Create the tables:

   ```bash
   cd server
   npm run db:create
   ```

4. Send the settings to Vercel and deploy, from the main folder:

   ```bash
   npx vercel link
   npm run vercel:env
   npx vercel deploy --prod
   ```

`vercel.json` sets the region. Keep it the same as the database's. `.vercelignore` keeps `.env` files out of the upload.

**Coming from the first version of this project?** Set `LEGACY_DATABASE_URL`, then run `npm run db:import -- --owner teacher@example.com` in `server/`. It copies the old records into the workspace of that teacher and leaves the old database as it was. That account has no password yet, so sign in with an emailed code.

### Build the app

These use [EAS](https://docs.expo.dev/eas/), so run `npm install -g eas-cli` and `eas login` first. In `mobile/`:

```bash
npm run build:apk
npm run update -- --message "What changed"
```

The first makes an APK you can install on any Android phone. The second sends new code to phones that already have it, with no reinstall. If you add or upgrade a native package, raise `version` in `app.json` and build a new APK.

## API

Interactive documentation is at [`/api/docs`](https://academic-std-management-sys.vercel.app/api/docs/). Every record type works the same way:

| Request | Does |
|---|---|
| `GET /api/students?search=ali&departmentId=…&sortBy=name&sortOrder=asc&page=2` | Lists, with search, filters, sorting and paging |
| `POST /api/students` | Adds one |
| `GET`, `PATCH` or `DELETE /api/students/:id` | Reads, changes or deletes one |
| `GET` or `PUT /api/register` | Reads or saves a class's attendance for a day |
| `GET` or `PUT /api/marksheet` | Reads or saves a subject's marks |
| `GET /api/analytics` | Totals, trends and students below the minimum |
| `GET /api/student` | A student's own classes, attendance and results |
| `POST /api/student/requests` | Asks to join a class |
| `GET /api/requests` | The students asking to join a teacher's classes |
| `PATCH /api/account/card` | Changes the phone number, address and number on your card |
| `PUT /api/account/photo` | Saves your profile picture |
| `GET /api/notifications` | What is new |
| `PATCH /api/admin/users/:id` | Approves, turns down, suspends or restores an account |

Errors are always JSON, with a message written for people:

```json
{
  "success": false,
  "code": "VALIDATION_ERROR",
  "message": "Name is required",
  "errors": [{ "field": "name", "message": "Name is required" }]
}
```

## Security

- **Separate workspaces.** Every record belongs to an account, and every query is limited to its owner. The database enforces it too: a record can't be linked to one in another workspace. Tests try to read, change, delete and link across accounts, for every kind of record.
- **Separate portals.** Each account is a student, a teacher or an admin, and the API checks which on every request. Signing up never makes an admin.
- **Private pictures.** Photos are kept in the database and need a session to open. A student's picture is seen by the student, admins and the teachers who have them in their records.
- **Sign-in limits.** After 8 wrong passwords or 10 wrong codes in 15 minutes, an address has to wait. At most 5 codes are sent to it in the same time. Each IP address has its own limits as well.
- **Codes** expire after 10 minutes and are stored hashed. Forms answer the same way whether or not an address has an account.
- **Browser protection.** A strict content security policy, HTTPS only, no framing, and requests from other sites are refused.
- **Secrets** live in `server/.env` and in Vercel's settings, never in the repository.

## Photographs

From [Unsplash](https://unsplash.com/license), free to use: [the class](https://unsplash.com/photos/professor-teaching-students-in-a-lecture-hall-1oefhxwrgP4) by Vitaly Gariev, [the archway](https://unsplash.com/photos/Ff6z2WaIC-I) by Lumin Osity, [the lecturer](https://unsplash.com/photos/RfiBK6Y_upQ) by Miguel Henriques, [the columns](https://unsplash.com/photos/r93UZeT3AQE) by Jason Leung, [the library](https://unsplash.com/photos/r0U2y0HhdGE) by Dominic Kurniawan Suryaputra, [the classroom](https://unsplash.com/photos/a-classroom-filled-with-lots-of-desks-and-chairs-Qw6wa96IvvQ) by Nathan Cima, [the notebook](https://unsplash.com/photos/person-holding-on-red-pen-while-writing-on-book-333oj7zFsdg) by lilartsy, [the graduates](https://unsplash.com/photos/people-throwing-hats-on-air-_kd5cxwZOK4) by Pang Yuhao, [the friends](https://unsplash.com/photos/a-group-of-people-sitting-around-a-wooden-table-LCwo5opgr9M) by Sanket Mishra and [the campus](https://unsplash.com/photos/a-couple-of-people-that-are-standing-in-front-of-a-building-0UnuYI_HrTA) by The Jopwell Collection.

## Author

**Muhammad Sibtain Khan**: [GitHub](https://github.com/gyarados1865), [LinkedIn](https://www.linkedin.com/in/muhammad-sibtain-khan-657a67405/)

## License

MIT
