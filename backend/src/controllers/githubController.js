import * as githubService from "../services/githubService.js";

export async function loadRepo(request, response, next) {
  try {
    const { url } = request.body;
    if (!url) {
      return response.status(400).json({ error: "GitHub URL is required." });
    }

    // Extract owner and repo from URL
    // Format: https://github.com/owner/repo
    const match = url.match(/github\.com\/([^/]+)\/([^/]+)/);
    if (!match) {
      return response.status(400).json({ error: "Invalid GitHub URL format." });
    }

    const [, owner, repoName] = match;
    const cleanRepoName = repoName.replace(/\.git$/, "");

    const files = await githubService.getRepoStructure(owner, cleanRepoName);
    
    response.json({
      owner,
      repo: cleanRepoName,
      files: files.map(f => f.path)
    });
  } catch (error) {
    next(error);
  }
}

export async function getFile(request, response, next) {
  try {
    const { owner, repo, path } = request.query;
    if (!owner || !repo || !path) {
      return response.status(400).json({ error: "Owner, repo, and path are required." });
    }

    const content = await githubService.getFileContent(owner, repo, path);
    response.json({ content });
  } catch (error) {
    next(error);
  }
}
