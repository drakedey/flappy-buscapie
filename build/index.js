"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const supabase_js_1 = require("@supabase/supabase-js");
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const app = (0, express_1.default)();
app.use(express_1.default.json());
app.use((0, cors_1.default)());
// Initialize Supabase
const supabase = (0, supabase_js_1.createClient)(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
// 1. Login / Create User
// POST /api/users
// Body: { "username": "..." }
// Response: { "id": 1, "username": "...", "highScore": 100 }
app.post('/api/users', async (req, res) => {
    const { username } = req.body;
    if (!username) {
        return res.status(400).json({ error: 'Username is required' });
    }
    try {
        // Check if user exists
        const { data: existingUser, error: fetchError } = await supabase
            .from('leaderboard')
            .select('*')
            .eq('username', username)
            .single();
        if (existingUser) {
            return res.json({
                id: existingUser.id,
                username: existingUser.username,
                highScore: existingUser.score
            });
        }
        // Create new user
        const { data: newUser, error: insertError } = await supabase
            .from('leaderboard')
            .insert({ username, score: 0 })
            .select()
            .single();
        if (insertError) {
            console.error('Insert Error:', insertError);
            return res.status(500).json({ error: insertError.message });
        }
        return res.json({
            id: newUser.id,
            username: newUser.username,
            highScore: newUser.score
        });
    }
    catch (err) {
        console.error('Server Error:', err);
        return res.status(500).json({ error: err.message });
    }
});
// 2. Get User Stats
// GET /api/users/{username}
app.get('/api/users/:username', async (req, res) => {
    const { username } = req.params;
    const { data, error } = await supabase
        .from('leaderboard')
        .select('*')
        .eq('username', username)
        .single();
    if (error) {
        return res.status(404).json({ error: 'User not found' });
    }
    res.json({
        id: data.id,
        username: data.username,
        highScore: data.score
    });
});
// 3. Submit Score
// POST /api/scores
// Body: { "userId": 1, "score": 50 }
// Response: { "newHighScore": boolean, "currentHighScore": 100 }
app.post('/api/scores', async (req, res) => {
    const { userId, score, username } = req.body; // Allow username as fallback
    if (typeof score !== 'number') {
        return res.status(400).json({ error: 'Score must be a number' });
    }
    try {
        // Find user to get current score
        let query = supabase.from('leaderboard').select('*');
        if (userId) {
            query = query.eq('id', userId);
        }
        else if (username) {
            query = query.eq('username', username);
        }
        else {
            return res.status(400).json({ error: 'userId or username required' });
        }
        const { data: user, error: fetchError } = await query.single();
        if (fetchError || !user) {
            return res.status(404).json({ error: 'User not found' });
        }
        const currentHighScore = user.score;
        let newHighScore = false;
        if (score > currentHighScore) {
            // Update score
            const { error: updateError } = await supabase
                .from('leaderboard')
                .update({ score, updated_at: new Date().toISOString() })
                .eq('id', user.id);
            if (updateError) {
                return res.status(500).json({ error: updateError.message });
            }
            newHighScore = true;
        }
        return res.json({
            newHighScore,
            currentHighScore: newHighScore ? score : currentHighScore
        });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
// 4. Leaderboard
// GET /api/leaderboard
// Response: Array of { "username": "...", "score": 100 }
app.get('/api/leaderboard', async (req, res) => {
    const { data, error } = await supabase
        .from('leaderboard')
        .select('username, score')
        .order('score', { ascending: false })
        .limit(10);
    if (error) {
        return res.status(500).json({ error: error.message });
    }
    res.json(data);
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
