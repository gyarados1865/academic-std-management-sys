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

const subjects = [
  ["Database Systems", "CS-301", 3, [1, 3]],
  ["Operating Systems", "CS-303", 4, [2, 4]],
  ["Software Engineering", "CS-305", 3, [1, 4]],
  ["Circuit Analysis", "EE-201", 3, [2, 5]],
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

/** A small, believable college: two departments, twenty students, ten weeks of classes. */
export const buildSampleData = (ownerId, today = new Date()) => {
  const random = randomFrom(20261);
  const row = (values) => ({ id: randomUUID(), ownerId, ...values });
  const year = String(today.getUTCFullYear()).slice(2);

  const [computing, electrical] = [
    row({ name: "Computer Science", code: "CS", description: "Software, data and systems" }),
    row({ name: "Electrical Engineering", code: "EE", description: "Circuits, power and signals" }),
  ];
  const teachers = [
    row({ name: "Dr. Nadia Aslam", employeeId: "EMP-014", designation: "Associate Professor", qualification: "PhD Computer Science", ...contact(40), departmentId: computing.id }),
    row({ name: "Imran Rafiq", employeeId: "EMP-022", designation: "Lecturer", qualification: "MS Software Engineering", ...contact(41), departmentId: computing.id }),
    row({ name: "Dr. Salman Akhtar", employeeId: "EMP-031", designation: "Assistant Professor", qualification: "PhD Electrical Engineering", ...contact(42), departmentId: electrical.id }),
  ];
  const courses = [
    row({ name: "BS Computer Science", code: "BSCS", durationYears: 4, totalSemesters: 8, departmentId: computing.id }),
    row({ name: "BS Electrical Engineering", code: "BSEE", durationYears: 4, totalSemesters: 8, departmentId: electrical.id }),
  ];
  const semesters = [
    row({ name: "Semester 5", number: 5, status: "ACTIVE", courseId: courses[0].id }),
    row({ name: "Semester 3", number: 3, status: "ACTIVE", courseId: courses[1].id }),
  ];
  const subjectRows = subjects.map(([name, code, creditHours], index) =>
    row({
      name,
      code,
      creditHours,
      semesterId: semesters[code.startsWith("EE") ? 1 : 0].id,
      teacherId: teachers[[0, 1, 1, 2][index]].id,
    })
  );
  const studentRows = students.map(([name, gender], index) => {
    const inComputing = index < 14;
    return row({
      name,
      gender,
      email: `${name.toLowerCase().replace(" ", ".")}@example.test`,
      ...contact(index),
      registrationNumber: `FA${year}-${inComputing ? "BCS" : "BEE"}-${String(index + 1).padStart(3, "0")}`,
      departmentId: inComputing ? computing.id : electrical.id,
    });
  });

  const enrollment = [];
  const attendance = [];
  const result = [];
  const end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - DAY;

  subjectRows.forEach((subject, subjectIndex) => {
    const weekdays = subjects[subjectIndex][3];

    studentRows.forEach((student, studentIndex) => {
      const takesIt = subjectIndex === 3 ? studentIndex >= 14 : studentIndex < 14;
      if (!takesIt) return;

      const reliability = students[studentIndex][2];
      enrollment.push(row({ studentId: student.id, subjectId: subject.id }));

      for (let day = end - 70 * DAY; day <= end; day += DAY) {
        const date = new Date(day);
        if (!weekdays.includes(date.getUTCDay())) continue;
        const roll = random();
        const status = roll < reliability - 0.05 ? "PRESENT" : roll < reliability ? "LATE" : "ABSENT";
        attendance.push(row({ studentId: student.id, subjectId: subject.id, date, status }));
      }

      // The last subject has no exam yet, so the marksheet has something left to fill in.
      if (subjectIndex === 2) return;
      const marks = Math.round(Math.min(98, Math.max(28, reliability * 78 + (random() - 0.4) * 34)));
      result.push(
        row({ studentId: student.id, subjectId: subject.id, marks, totalMarks: 100, grade: gradeFor(marks, 100) })
      );
    });
  });

  return {
    department: [computing, electrical],
    teacher: teachers,
    student: studentRows,
    course: courses,
    semester: semesters,
    subject: subjectRows,
    enrollment,
    attendance,
    result,
  };
};
