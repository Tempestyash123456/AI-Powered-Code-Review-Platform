import simpleGit, { SimpleGit } from 'simple-git';
import fs from 'fs';
import path from 'path';
import os from 'os';

export class GitService {
  private repoUrl: string;
  private token: string;
  private tempDir: string | null = null;
  private git: SimpleGit;

  constructor(repoFullName: string, token: string) {
    this.token = token;
    // Construct authenticated GitHub URL
    this.repoUrl = `https://oauth2:${token}@github.com/${repoFullName}.git`;
    this.git = simpleGit();
  }

  async cloneRepo(): Promise<string> {
    this.tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'repo-'));
    await this.git.clone(this.repoUrl, this.tempDir);
    // Re-initialize git context in the cloned directory
    this.git = simpleGit(this.tempDir);
    return this.tempDir;
  }

  async getLatestDiff(): Promise<string> {
    if (!this.tempDir) throw new Error('Repository not cloned yet');
    
    // Get diff of the latest commit (HEAD~1 to HEAD)
    // For a real app, this might be a diff between branches, but for the MVP
    // we'll analyze the most recent commit.
    try {
      const diff = await this.git.diff(['HEAD~1', 'HEAD']);
      return diff;
    } catch (error) {
      // If there's only one commit, diffing against HEAD~1 will fail.
      // In that case, we can get the diff of the empty tree to HEAD.
      const diff = await this.git.raw(['diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD']);
      return diff;
    }
  }

  cleanup() {
    if (this.tempDir && fs.existsSync(this.tempDir)) {
      fs.rmSync(this.tempDir, { recursive: true, force: true });
    }
  }
}
