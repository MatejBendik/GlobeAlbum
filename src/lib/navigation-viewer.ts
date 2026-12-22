import "server-only";
import { cache } from "react";
import { authConfigured, getAuth, googleAvatarUrl } from "./auth";
import { getDb } from "./db";
import { syncIdentity } from "./domain";
import { AppError } from "./errors";
import { globeAvatarUrl } from "./storage";

export type NavigationViewer = {
  displayName: string;
  profileHref: string | null;
  avatarUrl: string | null;
};

export function toNavigationViewer(
  user: { name: string; avatarUrl: string | null },
  globe?: {
    displayName: string;
    published: boolean;
    username: string;
    avatarUrl: string | null;
  } | null,
): NavigationViewer {
  return {
    displayName: globe?.displayName || user.name,
    profileHref: globe?.published ? `/u/${globe.username}` : null,
    avatarUrl: globe?.avatarUrl ?? user.avatarUrl,
  };
}

const loadNavigationViewer = cache(
  async (): Promise<NavigationViewer | null> => {
    if (!authConfigured()) return null;
    const { data: session, error } = await getAuth().getSession();
    if (error)
      throw new AppError(
        "Could not check your session. Please try again.",
        503,
        "AUTH_UNAVAILABLE",
      );
    if (!session?.user) return null;

    const avatarUrl = googleAvatarUrl(session.user.image);
    const [existing] = await getDb().$queryRaw<
      {
        deleted: boolean;
        userId: string | null;
        name: string | null;
        email: string | null;
        emailVerified: boolean | null;
        username: string | null;
        displayName: string | null;
        published: boolean | null;
        avatarKey: string | null;
      }[]
    >`
      SELECT
        (d."userId" IS NOT NULL) AS "deleted",
        u."id" AS "userId",
        u."name",
        u."email",
        u."emailVerified",
        g."username",
        g."displayName",
        g."published",
        g."avatarKey"
      FROM (SELECT ${session.user.id}::text AS "userId") target
      LEFT JOIN "DeletedIdentity" d ON d."userId" = target."userId"
      LEFT JOIN "User" u ON u."id" = target."userId"
      LEFT JOIN "Globe" g ON g."userId" = u."id"
    `;
    if (existing?.deleted) return null;
    if (
      existing?.userId &&
      existing.name === session.user.name &&
      existing.email === session.user.email &&
      existing.emailVerified === session.user.emailVerified
    ) {
      const globe =
        existing.username !== null &&
        existing.displayName !== null &&
        existing.published !== null
          ? {
              username: existing.username,
              displayName: existing.displayName,
              published: existing.published,
              avatarUrl: globeAvatarUrl({
                username: existing.username,
                avatarKey: existing.avatarKey,
              }),
            }
          : null;
      return toNavigationViewer({ name: existing.name, avatarUrl }, globe);
    }

    const user = await syncIdentity(session.user);
    if (!user) return null;
    const globe = await getDb().globe.findUnique({
      where: { userId: user.id },
      select: {
        displayName: true,
        username: true,
        published: true,
        avatarKey: true,
      },
    });
    return toNavigationViewer(
      { name: user.name, avatarUrl },
      globe && { ...globe, avatarUrl: globeAvatarUrl(globe) },
    );
  },
);

export async function navigationViewer(): Promise<NavigationViewer | null> {
  return loadNavigationViewer();
}
