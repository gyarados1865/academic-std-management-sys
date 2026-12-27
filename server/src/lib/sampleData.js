import { randomUUID } from "node:crypto";

import { gradeFor } from "./grades.js";

const DAY = 24 * 60 * 60 * 1000;

const students = [
  ["Ayesha Malik", "FEMALE", 0.97],
  ["Hamza Sheikh", "MALE", 0.92],
  ["Zainab Raza", "FEMALE", 0.98],
  ["Usman Tariq", "MALE", 0.58],
  ["Fatima Noor", "FEMALE", 0.99],
  ["Bilal Ahmed", "MALE", 0.88],
  ["Mahnoor Ali", "FEMALE", 0.94],
  ["Saad Qureshi", "MALE", 0.82],
  ["Hira Yousaf", "FEMALE", 0.96],
  ["Omar Farooq", "MALE", 0.9],
  ["Sana Iqbal", "FEMALE", 0.91],
  ["Danish Khan", "MALE", 0.86],
  ["Rabia Hassan", "FEMALE", 0.66],
  ["Ali Hasan", "MALE", 0.68],
  ["Noor Fatima", "FEMALE", 0.93],
  ["Kashif Mehmood", "MALE", 0.62],
  ["Iqra Saleem", "FEMALE", 0.95],
  ["Taha Siddiqui", "MALE", 0.89],
  ["Maryam Javed", "FEMALE", 0.97],
  ["Faizan Butt", "MALE", 0.8],
];

/** [name, code, credit hours, teacher, weekdays]. The last two semesters have not been taught yet. */
const semesters = [
  {
    course: 0,
    number: 5,
    status: "ACTIVE",
    students: [0, 14],
    subjects: [
      ["Database Systems", "CS-301", 3, 0, [1, 3]],
      ["Operating Systems", "CS-303", 4, 1, [2, 4]],
      ["Software Engineering", "CS-305", 3, 1, [1, 4]],
    ],
  },
  { course: 1, number: 3, status: "ACTIVE", students: [14, 20], subjects: [["Data Structures", "SE-201", 4, 2, [2, 5]]] },
  {
    course: 0,
    number: 6,
    status: "UPCOMING",
    students: [0, 0],
    subjects: [
      ["Computer Networks", "CS-302", 3, 0, []],
      ["Artificial Intelligence", "CS-304", 3, 2, []],
    ],
  },
];

/** Made-up places and numbers, so the sample cards look like real ones. */
const areas = ["Gulberg III, Lahore", "Model Town, Lahore", "F-10/2, Islamabad", "Satellite Town, Rawalpindi", "Clifton Block 5, Karachi", "Hayatabad Phase 3, Peshawar"];
const contact = (index) => ({
  phone: `0300 555 0${100 + index}`,
  address: `House ${((index * 7) % 60) + 3}, Street ${((index * 5) % 19) + 1}, ${areas[index % areas.length]}`,
});

/** The same numbers every time, so the sample always looks the same. */
const randomFrom = (seed) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

/** A small, believable department: two courses, twenty students, ten weeks of classes. */
export const buildSampleData = (departmentId, today = new Date()) => {
  const random = randomFrom(20261);
  const row = (values) => ({ id: randomUUID(), departmentId, ...values });
  const year = String(today.getUTCFullYear()).slice(2);

  const teacher = [
    row({ name: "Dr. Nadia Aslam", employeeId: "EMP-014", designation: "Associate Professor", qualification: "PhD Computer Science", ...contact(40) }),
    row({ name: "Imran Rafiq", employeeId: "EMP-022", designation: "Lecturer", qualification: "MS Software Engineering", ...contact(41) }),
    row({ name: "Dr. Salman Akhtar", employeeId: "EMP-031", designation: "Assistant Professor", qualification: "PhD Artificial Intelligence", ...contact(42) }),
  ];
  const course = [
    row({ name: "BS Computer Science", code: "BSCS", durationYears: 4, totalSemesters: 8 }),
    row({ name: "BS Software Engineering", code: "BSSE", durationYears: 4, totalSemesters: 8 }),
  ];

  const semester = [];
  const subject = [];
  const student = [];
  const enrollment = [];
  const attendance = [];
  const result = [];
  const end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - DAY;

  for (const { course: place, number, status, students: [from, to], subjects } of semesters) {
    const taught = row({ name: `Semester ${number}`, number, status, courseId: course[place].id });
    semester.push(taught);

    const members = students.slice(from, to).map(([name, gender, reliability], index) => {
      const person = row({
        name,
        gender,
        email: `${name.toLowerCase().replace(" ", ".")}@example.test`,
        ...contact(from + index),
        registrationNumber: `${course[place].code}-${year}-${String(from + index + 1).padStart(3, "0")}`,
        semesterId: taught.id,
      });
      student.push(person);
      return { id: person.id, reliability };
    });

    for (const [name, code, creditHours, teacherIndex, weekdays] of subjects) {
      const lesson = row({ name, code, creditHours, semesterId: taught.id, teacherId: teacher[teacherIndex].id });
      subject.push(lesson);

      for (const { id: studentId, reliability } of members) {
        enrollment.push(row({ studentId, subjectId: lesson.id }));

        for (let day = end - 70 * DAY; day <= end; day += DAY) {
          const date = new Date(day);
          if (!weekdays.includes(date.getUTCDay())) continue;
          const roll = random();
          const mark = roll < reliability - 0.05 ? "PRESENT" : roll < reliability ? "LATE" : "ABSENT";
          attendance.push(row({ studentId, subjectId: lesson.id, date, status: mark }));
        }

        // This one has no exam yet, so the marksheet has something left to fill in.
        if (code === "CS-305") continue;
        const marks = Math.round(Math.min(98, Math.max(28, reliability * 78 + (random() - 0.4) * 34)));
        result.push(row({ studentId, subjectId: lesson.id, marks, totalMarks: 100, grade: gradeFor(marks, 100) }));
      }
    }
  }

  return { teacher, student, course, semester, subject, enrollment, attendance, result };
};
