import prisma from "../lib/prisma.js";

export const getDashboardStats = async () => {
  const counts = {
    totalStudents: prisma.student.count(),
    totalTeachers: prisma.teacher.count(),
    totalDepartments: prisma.department.count(),
    totalCourses: prisma.course.count(),
    totalSemesters: prisma.semester.count(),
    totalSubjects: prisma.subject.count(),
    totalEnrollments: prisma.enrollment.count(),
    totalAttendanceRecords: prisma.attendance.count(),
    totalResults: prisma.result.count(),
  };

  const values = await Promise.all(Object.values(counts));

  return Object.fromEntries(Object.keys(counts).map((key, index) => [key, values[index]]));
};
