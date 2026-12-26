import { notFound } from "../lib/errors.js";
import prisma from "../lib/prisma.js";

/** In a search, % and _ are ordinary characters. */
export const literal = (text) => text.replace(/[\\%_]/g, "\\$&");

/** nest("course.name", x) → { course: { name: x } } */
const nest = (path, value) => path.split(".").reduceRight((inner, key) => ({ [key]: inner }), value);

const whereFor = ({ search = [], filters = {}, dateRange }, ownerId, query) => {
  const where = { ownerId };

  for (const key of Object.keys(filters)) {
    if (query[key] !== undefined) where[key] = query[key];
  }

  if (dateRange && (query.from || query.to)) {
    where[dateRange] = { gte: query.from, lte: query.to };
  }

  if (query.search) {
    const contains = literal(query.search);
    where.OR = search.map((path) => nest(path, { contains, mode: "insensitive" }));
  }

  return where;
};

/**
 * Every function takes the owner first and puts it in the query itself. A record
 * in another workspace is therefore "not found", the same as one that never existed.
 */
export const crudService = (resource) => {
  const table = prisma[resource.model];
  const { include, detail = include, label } = resource;

  const findOrThrow = async (ownerId, id, args = {}) => {
    const record = await table.findFirst({ where: { id, ownerId }, ...args });
    if (!record) throw notFound(label);
    return record;
  };

  return {
    async list(ownerId, query) {
      const { page, limit, sortBy, sortOrder } = query;
      const where = whereFor(resource, ownerId, query);

      const [data, total] = await Promise.all([
        table.findMany({
          where,
          include,
          // The id breaks ties, so a record never shows up on two pages.
          orderBy: [nest(resource.sortPaths?.[sortBy] ?? sortBy, sortOrder), { id: "asc" }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        table.count({ where }),
      ]);

      return {
        data,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      };
    },

    get: (ownerId, id) => findOrThrow(ownerId, id, { include: detail }),

    async create(ownerId, body) {
      await resource.check?.(body, ownerId, prisma);
      const data = resource.prepare?.(body, body) ?? body;
      const record = await table.create({ data: { ...data, ownerId }, include });
      await resource.afterSave?.(ownerId, record, "created");
      return record;
    },

    async update(ownerId, id, body) {
      const merged = { ...(await findOrThrow(ownerId, id)), ...body };
      await resource.check?.(merged, ownerId, prisma);
      const data = resource.prepare?.(body, merged) ?? body;
      const record = await table.update({ where: { id, ownerId }, data, include });
      await resource.afterSave?.(ownerId, record, "updated");
      return record;
    },

    async remove(ownerId, id) {
      const record = await findOrThrow(ownerId, id);
      await prisma.$transaction(async (tx) => {
        await resource.beforeRemove?.(tx, ownerId, id);
        await tx[resource.model].delete({ where: { id, ownerId } });
      });
      await resource.afterRemove?.(ownerId, record);
    },
  };
};
