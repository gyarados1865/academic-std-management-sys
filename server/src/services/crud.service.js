import { notFound } from "../lib/errors.js";
import prisma from "../lib/prisma.js";

/** In a search, % and _ are ordinary characters. */
export const literal = (text) => text.replace(/[\\%_]/g, "\\$&");

/** nest("course.name", x) → { course: { name: x } } */
const nest = (path, value) => path.split(".").reduceRight((inner, key) => ({ [key]: inner }), value);

const whereFor = ({ within, search = [], filters = {}, filterWhere = {}, dateRange }, scope, query) => {
  const all = [within(scope)];

  for (const key of Object.keys(filters)) {
    if (query[key] !== undefined) all.push(filterWhere[key]?.(query[key], scope) ?? { [key]: query[key] });
  }

  if (dateRange && (query.from || query.to)) {
    all.push({ [dateRange]: { gte: query.from, lte: query.to } });
  }

  if (query.search) {
    const contains = literal(query.search);
    all.push({ OR: search.map((path) => nest(path, { contains, mode: "insensitive" })) });
  }

  return { AND: all };
};

/**
 * Every function takes the scope first and puts it in the query itself. A record
 * outside it is therefore "not found", the same as one that never existed.
 */
export const crudService = (resource) => {
  const table = prisma[resource.model];
  const { within, include, detail = include, omit = () => ({}), label } = resource;

  const findOrThrow = async (scope, id, args = {}) => {
    const record = await table.findFirst({ where: { AND: [{ id }, within(scope)] }, ...args });
    if (!record) throw notFound(label);
    return record;
  };

  /** Saves, and lets the resource bring everything that depends on it along in the same step. */
  const save = async (scope, before, write) => {
    const [record, followed] = await prisma.$transaction(async (tx) => {
      const saved = await write(tx[resource.model], { include: include(scope), omit: omit(scope) });
      return [saved, await resource.follow?.(tx, saved, before)];
    });
    await resource.afterSave?.(record, before, followed);
    return record;
  };

  return {
    async list(scope, query) {
      const { page, limit, sortBy, sortOrder } = query;
      const where = whereFor(resource, scope, query);

      const [data, total] = await Promise.all([
        table.findMany({
          where,
          include: include(scope),
          omit: omit(scope),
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

    get: (scope, id) => findOrThrow(scope, id, { include: detail(scope), omit: omit(scope) }),

    async create(scope, body) {
      await resource.check?.(body, scope, prisma);
      const data = resource.prepare?.(body, body) ?? body;
      return save(scope, undefined, (rows, shape) => rows.create({ data: { ...data, departmentId: scope.departmentId }, ...shape }));
    },

    async update(scope, id, body) {
      const before = await findOrThrow(scope, id);
      const merged = { ...before, ...body };
      await resource.check?.(merged, scope, prisma, before);
      const data = resource.prepare?.(body, merged) ?? body;
      return save(scope, before, (rows, shape) => rows.update({ where: { id, departmentId: before.departmentId }, data, ...shape }));
    },

    async remove(scope, id) {
      const record = await findOrThrow(scope, id);
      await prisma.$transaction(async (tx) => {
        await resource.beforeRemove?.(tx, record);
        await tx[resource.model].delete({ where: { id, departmentId: record.departmentId } });
      });
      await resource.afterRemove?.(record);
    },
  };
};
