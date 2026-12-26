import { notFound } from "../lib/errors.js";
import prisma from "../lib/prisma.js";

/** nest("student.user.name", x) → { student: { user: { name: x } } } */
const nest = (path, value) => path.split(".").reduceRight((inner, key) => ({ [key]: inner }), value);

const whereFor = ({ search = [], filters = {}, dateRange }, query) => {
  const where = {};

  for (const key of Object.keys(filters)) {
    if (query[key] !== undefined) where[key] = query[key];
  }

  if (dateRange && (query.from || query.to)) {
    where[dateRange] = { gte: query.from, lte: query.to };
  }

  if (query.search) {
    where.OR = search.map((path) => nest(path, { contains: query.search, mode: "insensitive" }));
  }

  return where;
};

export const crudService = (resource) => {
  const table = prisma[resource.model];
  const { include, detail = include, label } = resource;

  const findOrThrow = async (id, args = {}) => {
    const record = await table.findUnique({ where: { id }, ...args });
    if (!record) throw notFound(label);
    return record;
  };

  return {
    async list(query) {
      const { page, limit, sortBy, sortOrder } = query;
      const where = whereFor(resource, query);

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

    get: (id) => findOrThrow(id, { include: detail }),

    async create(body) {
      await resource.check?.(body, prisma);
      const data = resource.prepare?.(body, body) ?? body;

      return resource.create
        ? resource.create(prisma, data, include)
        : table.create({ data, include });
    },

    async update(id, body) {
      const merged = { ...(await findOrThrow(id)), ...body };
      await resource.check?.(merged, prisma);
      const data = resource.prepare?.(body, merged) ?? body;

      return resource.update
        ? resource.update(prisma, id, data, include)
        : table.update({ where: { id }, data, include });
    },

    async remove(id) {
      await findOrThrow(id);
      await (resource.remove ? resource.remove(prisma, id) : table.delete({ where: { id } }));
    },
  };
};
