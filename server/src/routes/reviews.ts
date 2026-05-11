import { Router } from 'express';
import { createClient } from '@supabase/supabase-js';
import { GitService } from '../services/git';
import { AIService } from '../services/ai';
import dotenv from 'dotenv';

dotenv.config();

const router = Router();

// Initialize Supabase Service Role client to bypass RLS for backend operations
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

router.post('/', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'No authorization header' });
  }

  const { repoFullName, repoId, ownerId } = req.body;
  
  if (!repoFullName || !repoId || !ownerId) {
    return res.status(400).json({ error: 'Missing required fields (repoFullName, repoId, ownerId)' });
  }

  const token = authHeader.split(' ')[1];
  let gitService: GitService | null = null;

  try {
    // 1. Clone the repository
    gitService = new GitService(repoFullName, token);
    console.log(`Cloning repository ${repoFullName}...`);
    await gitService.cloneRepo();

    // 2. Get the latest diff
    console.log(`Getting diff for ${repoFullName}...`);
    const diff = await gitService.getLatestDiff();

    if (!diff || diff.trim() === '') {
      return res.status(400).json({ error: 'No recent changes found to review.' });
    }

    // 3. Send to AI for review
    console.log(`Sending diff to Gemini for analysis...`);
    const reviewResult = await AIService.generateReview(diff);

    // 4. Save results to Supabase
    console.log(`Saving review results to database...`);
    
    // Check if repo exists in DB, if not, insert it
    let dbRepoId = null;
    const { data: existingRepo } = await supabase
      .from('repositories')
      .select('id')
      .eq('github_url', `https://github.com/${repoFullName}`)
      .single();

    if (existingRepo) {
      dbRepoId = existingRepo.id;
    } else {
      console.log(`Inserting new repository into database: ${repoFullName}`);
      const { data: newRepo, error: repoError } = await supabase
        .from('repositories')
        .insert({
          owner_id: ownerId,
          repo_name: repoFullName,
          github_url: `https://github.com/${repoFullName}`,
          is_private: false, // You might want to pass this from the frontend
        })
        .select()
        .single();
        
      if (repoError) throw repoError;
      dbRepoId = newRepo.id;
    }

    // Insert Review
    const { data: review, error: reviewError } = await supabase
      .from('reviews')
      .insert({
        repo_id: dbRepoId,
        overall_score: reviewResult.overall_score,
        ai_summary: reviewResult.ai_summary,
        commit_hash: 'latest', // Ideally extract the actual hash from git log
      })
      .select()
      .single();

    if (reviewError) throw reviewError;

    // Insert Review Comments
    if (reviewResult.comments && reviewResult.comments.length > 0) {
      const commentsToInsert = reviewResult.comments.map(c => ({
        review_id: review.id,
        file_path: c.file_path,
        line_number: c.line_number,
        comment: c.comment,
        severity: c.severity,
        suggested_fix: c.suggested_fix,
      }));

      const { error: commentsError } = await supabase
        .from('review_comments')
        .insert(commentsToInsert);

      if (commentsError) throw commentsError;
    }

    res.json({ success: true, reviewId: review.id, result: reviewResult });
  } catch (error: any) {
    console.error('Error in review pipeline:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  } finally {
    if (gitService) {
      gitService.cleanup();
    }
  }
});

router.get('/:id', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'No authorization header' });
  }

  const { id } = req.params;

  try {
    // Fetch review and joined comments
    const { data: review, error } = await supabase
      .from('reviews')
      .select(`
        *,
        repositories (*),
        review_comments (*)
      `)
      .eq('id', id)
      .single();

    if (error) throw error;
    if (!review) return res.status(404).json({ error: 'Review not found' });

    res.json(review);
  } catch (error: any) {
    console.error('Error fetching review:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export const reviewRoutes = router;
