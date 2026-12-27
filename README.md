<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
  <img src="docs/logo-light.svg" width="150" alt="School Management System logo: a stack of books, a globe and an open book inside a ring">
</picture>

# SMS

SMS is a school management system for attendance, results and student records. There is a website, an Android app and a REST API, and all three share the same accounts and data.

Each person gets the portal for their job. Admins add departments, choose a teacher to head each one, and can open every record in the school. Heads of department (HODs) set up courses, semesters and subjects. Teachers mark registers and enter results. Students enroll in a semester and follow their own attendance and marks.

**[Open the site](https://academic-std-management-sys.vercel.app)** or read the [API documentation](https://academic-std-management-sys.vercel.app/api/docs/).

![The main page, with a photograph of a class where each student can be marked present, late or absent](docs/landing.jpg)

<p>
  <img src="docs/hod.jpg" width="49%" alt="The HOD portal: attendance by week, requests waiting, and every class in the department with its teacher">
  <img src="docs/attendance.jpg" width="49%" alt="The attendance register, with a column for each class and today's marks highlighted">
</p>
<p>
  <img src="docs/student.jpg" width="49%" alt="The student portal: their own attendance, classes, marks and latest results">
  <img src="docs/enroll.jpg" width="49%" alt="Enrolling in a semester, with the subjects and teachers that come with it">
</p>
<p>
  <img src="docs/admin.jpg" width="49%" alt="The admin portal: accounts waiting for approval, and totals for the week">
  <img src="docs/departments.jpg" width="49%" alt="The departments an admin has added, each with its head, in the dark theme">
</p>
<p>
  <img src="docs/analytics.jpg" width="49%" alt="Analytics for one department: attendance, results and the share of students who passed, with filters above and attendance by week below">
  <img src="docs/record.jpg" width="49%" alt="One student as an admin sees them: department, course, semester, teachers, attendance and marks in each subject, in the dark theme">
</p>
<p>
  <img src="docs/sign-in.jpg" width="49%" alt="The sign-in page, where you choose the student, teacher or HOD portal. Admins use the shield at the top">
  <img src="docs/cards.jpg" width="49%" alt="Student cards with name, roll number, phone and address, in the dark theme">
</p>
<p>
  <img src="docs/app-hod.jpg" width="19%" alt="The HOD portal in the app">
  <img src="docs/app-attendance.jpg" width="19%" alt="Marking attendance in the app">
  <img src="docs/app-student.jpg" width="19%" alt="The student portal in the app">
  <img src="docs/app-analytics.jpg" width="19%" alt="Analytics for the whole school in the app">
  <img src="docs/app-record.jpg" width="19%" alt="One student's record in the app, as an admin sees it, in the dark theme">
</p>

## What it does

**Admins**

- Approve or turn down new accounts. Nobody gets in before that.
- Add departments and choose a teacher as the head of each one. That teacher gets the HOD portal with the same email and password, and goes back to being a teacher when someone else takes over.
- Open any student, teacher, subject, course or department. Each page links to the others, so from a student you reach their department, course, subjects and teachers.
- Look but not change: only the head of a department and its teachers can edit its records.
- Suspend, restore or delete accounts, and see how the site is used.

**Heads of department**

- **Structure.** Add the department's courses, semesters and subjects, and choose who teaches each subject.
- **Requests.** Let students into a semester and teachers into the department. A student gets every subject of the semester, with its teacher, at once.
- **Records.** Students, teachers, enrollments, attendance and results, with search, filters, sorting and paging. Download everything as one file.
- **Teaching.** Look at any register in the department, and mark the subjects you teach yourself.

**Teachers**

- **Attendance.** Mark a whole class on one page, with the last classes beside it. On a keyboard, press P, L or A.
- **Results.** Type marks down a sheet and see each grade as you go.
- Ask to join a department. Its head then gives you your subjects, and you see those classes only.

**Students**

- Choose a department, course and semester, and ask to be enrolled. The subjects and teachers come with it.
- See your own attendance and results, and how many classes you can still miss, or have to attend, to stay above the minimum.

**Admins, heads and teachers**

- **Analytics.** Attendance over time and by weekday, grades, best results, who failed a subject and who is below the minimum. Every chart also has a table view.
- **Compare** courses, subjects and teachers side by side, and for admins whole departments.
- Admins see the whole school, heads their department, and teachers their own subjects. Filter by period, semester, subject and more.

**Everyone**

- **Cards.** Student and teacher cards with a picture, full name, roll number or employee ID, phone number and address. Print them at the size of a bank card, eight to a page, download them as pictures, or share them from the app.
- **Profile picture.** Add one from your computer, your phone's gallery or its camera.
- **Notifications.** Approvals, requests, attendance and new results, on the website and in the app.
- **Your account.** Sign in with a password or an emailed code, reset your password, change your email address, sign out other devices, or delete everything.

The website and the app have light and dark themes. The head of an empty department can fill it with an example term to look around.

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

Open http://localhost:5173. No real emails are sent locally, so the 6-digit codes appear in the terminal. To see every portal:

1. Sign up as `admin@example.test`. That address becomes the admin.
2. Sign up a teacher and a student with any other addresses, then approve both as the admin, under **Users**.
3. Still as the admin, open **Departments**, add one and choose the teacher as its head.
4. Sign in as that teacher. The HOD portal opens, and **Add sample data** fills the department.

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

**Coming from the first version of this project?** Set `LEGACY_DATABASE_URL`, then run `npm run db:import` in `server/`. It copies the old departments with everything in them and leaves the old database as it was. They arrive without a head, so sign in as an admin and choose a teacher for each one.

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
| `GET /api/students?search=ali&semesterId=…&sortBy=name&sortOrder=asc&page=2` | Lists, with search, filters, sorting and paging |
| `POST /api/students` | Adds one |
| `GET`, `PATCH` or `DELETE /api/students/:id` | Reads, changes or deletes one |
| `GET` or `PUT /api/register` | Reads or saves a class's attendance for a day |
| `GET` or `PUT /api/marksheet` | Reads or saves a subject's marks |
| `GET /api/analytics` | Totals, trends, comparisons and students below the minimum |
| `GET /api/student` | A student's own classes, attendance and results |
| `POST /api/student/request` | Asks to be enrolled in a semester |
| `POST /api/teacher/request` | Asks to teach in a department |
| `GET /api/department/requests` | The students and teachers asking to be let in |
| `POST /api/department/requests/:id/accept` | Lets one in |
| `PATCH /api/account/card` | Changes the phone number, address and number on your card |
| `PUT /api/account/photo` | Saves your profile picture |
| `GET /api/notifications` | What is new |
| `PATCH /api/admin/users/:id` | Approves, turns down, suspends or restores an account |
| `POST /api/admin/departments` | Adds a department, with a teacher as its head |
| `GET /api/admin/departments/:id` | One department with its head, courses, subjects and teachers |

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

- **Separate departments.** Every record belongs to a department, and every query is limited to it. Teachers reach only the subjects they teach, and students only their own records. Admins can read every department, but the API refuses any change they try to make to its records. The database enforces it too: a record can't be linked to one in another department. Tests try to read, change, delete and link across departments, for every kind of record.
- **Separate portals.** Each account is a student, a teacher, an HOD or an admin, and the API checks which on every request. Signing up never makes an admin or an HOD: only an admin can make a teacher the head of a department.
- **Private pictures.** Photos are kept in the database and need a session to open. A student's picture is seen by the student, their teachers, the head of their department and admins.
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
