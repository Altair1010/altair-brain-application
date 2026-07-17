import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import type { SearchInput } from '@/lib/validators/search';

export type SearchResultItem = {
  id: string;
  type: string;
  status: string;
  title: string;
  url: string | null;
  previewTitle: string | null;
  priority: string;
  taskStatus: string | null;
  dueAt: Date | null;
  startAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  headline: string;
  rank: number;
  spaces: { spaceId: string; name: string; color: string }[];
  tags: { tagId: string; name: string }[];
};

export async function searchItems(
  userId: string,
  input: SearchInput,
): Promise<SearchResultItem[]> {
  const { query, types, spaceIds, tagIds, fromDate, toDate, sort } = input;

  const conds: Prisma.Sql[] = [
    Prisma.sql`i."userId" = ${userId}::uuid`,
    Prisma.sql`i."deletedAt" IS NULL`,
    Prisma.sql`i."tsv" @@ websearch_to_tsquery('simple', unaccent(${query}))`,
  ];

  if (types.length > 0) {
    conds.push(Prisma.sql`i."type" = ANY(ARRAY[${Prisma.join(types)}]::text[])`);
  }
  if (fromDate) {
    conds.push(Prisma.sql`i."createdAt" >= ${new Date(fromDate)}`);
  }
  if (toDate) {
    conds.push(Prisma.sql`i."createdAt" <= ${new Date(toDate)}`);
  }

  const whereClause = Prisma.join(conds, ' AND ');

  // Space filter: item must belong to ALL selected spaces
  const spaceHaving =
    spaceIds.length > 0
      ? Prisma.sql`HAVING COUNT(DISTINCT isp."spaceId") FILTER (WHERE isp."spaceId" = ANY(ARRAY[${Prisma.join(spaceIds)}]::text[])) = ${spaceIds.length}`
      : Prisma.sql``;

  // Tag filter: item must have ALL selected tags
  const tagHaving =
    tagIds.length > 0
      ? Prisma.sql`HAVING COUNT(DISTINCT itg."tagId") FILTER (WHERE itg."tagId" = ANY(ARRAY[${Prisma.join(tagIds)}]::text[])) = ${tagIds.length}`
      : Prisma.sql``;

  // Combined HAVING (both space + tag)
  let havingClause: Prisma.Sql;
  if (spaceIds.length > 0 && tagIds.length > 0) {
    havingClause = Prisma.sql`HAVING
      COUNT(DISTINCT isp."spaceId") FILTER (WHERE isp."spaceId" = ANY(ARRAY[${Prisma.join(spaceIds)}]::text[])) = ${spaceIds.length}
      AND COUNT(DISTINCT itg."tagId") FILTER (WHERE itg."tagId" = ANY(ARRAY[${Prisma.join(tagIds)}]::text[])) = ${tagIds.length}`;
  } else if (spaceIds.length > 0) {
    havingClause = spaceHaving;
  } else if (tagIds.length > 0) {
    havingClause = tagHaving;
  } else {
    havingClause = Prisma.sql``;
  }

  const orderClause =
    sort === 'newest'
      ? Prisma.sql`i."createdAt" DESC`
      : Prisma.sql`rank DESC, i."updatedAt" DESC`;

  const rows = await prisma.$queryRaw<
    {
      id: string;
      type: string;
      status: string;
      title: string;
      url: string | null;
      previewTitle: string | null;
      priority: string;
      taskStatus: string | null;
      dueAt: Date | null;
      startAt: Date | null;
      createdAt: Date;
      updatedAt: Date;
      headline: string;
      rank: number;
      spaces: { spaceId: string; name: string; color: string }[];
      tags: { tagId: string; name: string }[];
    }[]
  >(Prisma.sql`
    SELECT
      i."id",
      i."type",
      i."status",
      i."title",
      i."url",
      i."previewTitle",
      i."priority",
      i."taskStatus",
      i."dueAt",
      i."startAt",
      i."createdAt",
      i."updatedAt",
      ts_rank(i."tsv", websearch_to_tsquery('simple', unaccent(${query}))) AS rank,
      ts_headline(
        'simple',
        unaccent(COALESCE(i."title", '') || ' ' || COALESCE(i."plainText", '')),
        websearch_to_tsquery('simple', unaccent(${query})),
        'MaxWords=20, MinWords=5, MaxFragments=2, FragmentDelimiter=<br>'
      ) AS headline,
      COALESCE(
        json_agg(DISTINCT jsonb_build_object(
          'spaceId', s."id", 'name', s."name", 'color', s."color"
        )) FILTER (WHERE s."id" IS NOT NULL),
        '[]'::json
      ) AS spaces,
      COALESCE(
        json_agg(DISTINCT jsonb_build_object(
          'tagId', t."id", 'name', t."name"
        )) FILTER (WHERE t."id" IS NOT NULL),
        '[]'::json
      ) AS tags
    FROM "Item" i
    LEFT JOIN "ItemSpace" isp ON isp."itemId" = i."id"
    LEFT JOIN "Space" s ON s."id" = isp."spaceId"
    LEFT JOIN "ItemTag" itg ON itg."itemId" = i."id"
    LEFT JOIN "Tag" t ON t."id" = itg."tagId"
    WHERE ${whereClause}
    GROUP BY i."id"
    ${havingClause}
    ORDER BY ${orderClause}
    LIMIT 50
  `);

  return rows as SearchResultItem[];
}
