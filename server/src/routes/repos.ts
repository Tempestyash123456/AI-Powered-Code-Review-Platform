import { Router } from 'express';

const router = Router();

router.get('/', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'No authorization header' });
  }

  // Expecting "Bearer <github_token>"
  const token = authHeader.split(' ')[1];

  try {
    const response = await fetch('https://api.github.com/user/repos?sort=updated&per_page=100', {
      headers: {
        Authorization: `token ${token}`,
        'User-Agent': 'AI-Code-Review-Platform',
      },
    });

    if (!response.ok) {
      const errorData = await response.json();
      return res.status(response.status).json({ error: errorData.message || 'Failed to fetch repositories from GitHub' });
    }

    const repos = await response.json();
    
    // Simplify the response
    const simplifiedRepos = repos.map((repo: any) => ({
      id: repo.id,
      name: repo.name,
      full_name: repo.full_name,
      private: repo.private,
      url: repo.html_url,
      description: repo.description,
      language: repo.language,
      updated_at: repo.updated_at,
    }));

    res.json(simplifiedRepos);
  } catch (error: any) {
    console.error('Error fetching repos:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/content', async (req, res) => {
  const authHeader = req.headers.authorization;
  const { repoFullName, path } = req.query;

  if (!authHeader || !repoFullName || !path) {
    return res.status(400).json({ error: 'Missing required parameters' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const response = await fetch(`https://api.github.com/repos/${repoFullName}/contents/${path}`, {
      headers: {
        Authorization: `token ${token}`,
        'User-Agent': 'AI-Code-Review-Platform',
      },
    });

    if (!response.ok) {
      return res.status(response.status).json({ error: 'Failed to fetch file content' });
    }

    const data: any = await response.json();
    
    // GitHub returns content encoded in base64
    if (data.encoding === 'base64') {
      const content = Buffer.from(data.content, 'base64').toString('utf-8');
      return res.json({ content });
    }

    res.status(400).json({ error: 'Unsupported file encoding' });
  } catch (error) {
    console.error('Error fetching file content:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export const repoRoutes = router;
