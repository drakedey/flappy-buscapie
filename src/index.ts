import express, { Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import cors from 'cors';
import dotenv from 'dotenv';
import { LeaderboardEntry, ScoreSubmission } from './types';

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors());

// Initialize Supabase with SERVICE ROLE key (Admin access)
// WARNING: Never expose this key to the client side.
const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
);

/**
 * 1. POST /score - Insert or Update Score
 * Logic: "Upsert" - If username exists, update ONLY if new score is higher.
 */
app.post('/score', async (req: Request<{}, {}, ScoreSubmission>, res: Response) => {
    const { username, score } = req.body;

    if (!username || typeof score !== 'number') {
        return res.status(400).json({ error: 'Invalid input' });
    }

    // NOTE: The above upsert overwrites even if score is lower. 
    // To fix this without complex SQL, we often do:
    // 1. Try to Insert. 2. If conflict, check existing score. 3. Update if needed.
    // But for a true "High Score" system, standard SQL is best:

    /* 
       INSERT INTO leaderboard (username, score) VALUES ($1, $2)
       ON CONFLICT (username) 
       DO UPDATE SET score = GREATEST(leaderboard.score, EXCLUDED.score);
    */

    // Let's implement that logic manually via RPC (Remote Procedure Call) 
    // OR just logical check since we are in a Node backend:

    // 1. Get current user
    const { data: existingUser } = await supabase
        .from('leaderboard')
        .select('score')
        .eq('username', username)
        .single();

    if (existingUser) {
        // User exists, only update if new score is higher
        if (score > existingUser.score) {
            const { error: updateError } = await supabase
                .from('leaderboard')
                .update({ score, updated_at: new Date().toISOString() })
                .eq('username', username);

            if (updateError) return res.status(500).json({ error: updateError.message });
            return res.json({ message: 'Score updated', newHighScore: true });
        } else {
            return res.json({ message: 'Score not higher than existing', newHighScore: false });
        }
    } else {
        // New user, insert
        const { error: insertError } = await supabase
            .from('leaderboard')
            .insert({ username, score });

        if (insertError) return res.status(500).json({ error: insertError.message });
        return res.json({ message: 'User created', newHighScore: true });
    }
});

/**
 * 2. GET /scores - List Top Scores (Pagination)
 * Query params: page (default 1), limit (default 10)
 */
app.get('/scores', async (req: Request, res: Response) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const { data, error, count } = await supabase
        .from('leaderboard')
        .select('username, score', { count: 'exact' })
        .order('score', { ascending: false })
        .range(from, to);

    if (error) return res.status(500).json({ error: error.message });

    // Add rank numbers manually based on pagination
    const rankedData = data?.map((entry, index) => ({
        rank: from + index + 1,
        ...entry
    }));

    res.json({
        data: rankedData,
        total: count,
        page,
        totalPages: count ? Math.ceil(count / limit) : 0
    });
});

/**
 * 3. GET /user/:username - Get specific user rank and score
 */
app.get('/user/:username', async (req: Request, res: Response) => {
    const { username } = req.params;

    // Supabase doesn't have a direct .rank() method in the JS client.
    // We can use a custom RPC (Postgres Function) or a subquery.
    // For standard usage, a RPC is cleanest.

    const { data, error } = await supabase.rpc('get_user_rank', { target_username: username });

    if (error) return res.status(500).json({ error: error.message });

    // If user not found, data might be null or empty
    if (!data || data.length === 0) {
        return res.status(404).json({ error: 'User not found' });
    }

    res.json(data[0]); // Returns { username, score, rank }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});