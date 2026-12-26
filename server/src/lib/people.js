import bcrypt from "bcryptjs";

/** Never load the password column alongside a person. */
export const publicUser = {
  select: { id: true, name: true, email: true, role: true, createdAt: true },
};

/**
 * Students and teachers are each a login plus a profile. These keep the two rows
 * in step: both are written, or neither is.
 */
export const createPerson = (model, role) => (prisma, data, include) => {
  const { name, email, password, ...profile } = data;

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name, email, role, password: await bcrypt.hash(password, 10) },
    });

    return tx[model].create({ data: { ...profile, userId: user.id }, include });
  });
};

export const updatePerson = (model) => (prisma, id, data, include) => {
  const { name, email, password, ...profile } = data;

  return prisma.$transaction(async (tx) => {
    const { userId } = await tx[model].findUniqueOrThrow({ where: { id } });

    await tx.user.update({
      where: { id: userId },
      data: { name, email, ...(password && { password: await bcrypt.hash(password, 10) }) },
    });

    return tx[model].update({ where: { id }, data: profile, include });
  });
};

export const removePerson = (model) => async (prisma, id) => {
  const { userId } = await prisma[model].findUniqueOrThrow({ where: { id } });

  // The profile goes with its login (onDelete: Cascade).
  await prisma.user.delete({ where: { id: userId } });
};
