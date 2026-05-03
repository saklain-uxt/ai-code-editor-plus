import fetch from "node-fetch";

export async function getRepoStructure(owner, repo) {
  const url = `https://api.github.com/repos/${owner}/${repo}/git/trees/main?recursive=1`;
  
  // Try main branch first, then master if main fails
  let response = await fetch(url, {
    headers: {
      "Accept": "application/vnd.github.v3+json",
      "User-Agent": "Fixora-IDE"
    }
  });

  if (!response.ok) {
    const masterUrl = `https://api.github.com/repos/${owner}/${repo}/git/trees/master?recursive=1`;
    response = await fetch(masterUrl, {
      headers: {
        "Accept": "application/vnd.github.v3+json",
        "User-Agent": "Fixora-IDE"
      }
    });
  }

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Failed to fetch repository structure. Please check the URL and ensure the repo is public.");
  }

  const data = await response.json();
  return data.tree.filter(item => item.type === "blob"); // Only return files
}

export async function getFileContent(owner, repo, path) {
  const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
  const response = await fetch(url, {
    headers: {
      "Accept": "application/vnd.github.v3.raw",
      "User-Agent": "Fixora-IDE"
    }
  });

  if (!response.ok) {
    throw new Error("Failed to fetch file content.");
  }

  return response.text();
}
