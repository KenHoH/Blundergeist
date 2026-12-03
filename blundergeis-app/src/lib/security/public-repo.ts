import { cached } from "@/lib/cache";
import { octokit } from "@/lib/github/client";

// ---------------------------------------------------------------------------
// Public-repo guard
// The server calls GitHub with its own GITHUB_TOKEN. If that token can read
// private repos, any visitor could read them through our API. This guard
// allows public repos only. Private, internal and unknown repos return false.
// ---------------------------------------------------------------------------

const TTL_REPO_VISIBILITY = 10 * 60; // 10 min

export async function isPublicRepo(owner: string, repo: string): Promise<boolean> {
  return cached<boolean>(
    `repo-public:${owner.toLowerCase()}:${repo.toLowerCase()}`,
    async () => {
      try {
        const { data } = await octokit.repos.get({ owner, repo });
        return data.private === false && (data.visibility ?? "public") === "public";
      } catch (err) {
        if ((err as { status?: number }).status === 404) return false;
        throw err;
      }
    },
    TTL_REPO_VISIBILITY
  );
}
