import { prisma } from "../config/prisma.js";

export interface NeonUserRecord {
  id: string;
  name: string | null;
  email: string | null;
  role: string | null;
  createdAt?: Date | null;
}

export const findNeonUser = async (filter: {
  id?: string;
  email?: string;
}): Promise<NeonUserRecord | null> => {
  try {
    if (filter.id) {
      const rows = await prisma.$queryRaw<NeonUserRecord[]>`
                SELECT id, name, email, role, "createdAt"
                FROM neon_auth.user
                WHERE id = ${filter.id}::uuid
                LIMIT 1
            `;

      return rows[0] || null;
    }

    if (filter.email) {
      const rows = await prisma.$queryRaw<NeonUserRecord[]>`
                SELECT id, name, email, role, "createdAt"
                FROM neon_auth.user
                WHERE LOWER(email) = ${filter.email.trim().toLowerCase()}
                LIMIT 1
            `;

      return rows[0] || null;
    }

    return null;
  } catch (error) {
    console.error("Error finding Neon user:", error);
    return null;
  }
};

export const updateNeonUserRole = async (
  userId: string,
  role: string,
): Promise<void> => {
  try {
    await prisma.$executeRaw`
      UPDATE neon_auth.user
      SET role = ${role}, "updatedAt" = NOW()
      WHERE id = ${userId}::uuid AND (role IS NULL OR role != 'admin')
    `;
  } catch (e) {
    console.error(e);
  }
};

export const findNeonUsersByIds = async (
  ids: string[],
): Promise<Record<string, NeonUserRecord>> => {
  if (!ids || ids.length === 0) return {};
  try {
    const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
    const rows = await prisma.$queryRaw<NeonUserRecord[]>`
      SELECT id, name, email, role, "createdAt" as "createdAt"
      FROM neon_auth.user
      WHERE id::text = ANY(${uniqueIds})
    `;

    const map: Record<string, NeonUserRecord> = {};
    for (const row of rows) {
      map[row.id] = row;
    }
    return map;
  } catch (e) {
    console.error(e);
    return {};
  }
};

export const findNeonMerchants = async (): Promise<NeonUserRecord[]> => {
  try {
    return await prisma.$queryRaw<NeonUserRecord[]>`
      SELECT id, name, email, role, "createdAt" as "createdAt"
      FROM neon_auth.user
      WHERE role = 'merchant'
      ORDER BY "createdAt" DESC`;
  } catch (e) {
    console.error(e);
    return [];
  }
};
