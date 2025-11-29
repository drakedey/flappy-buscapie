export interface LeaderboardEntry {
    id?: number;
    username: string;
    score: number;
    rank?: number;
    created_at?: string;
    updated_at?: string;
}

export interface ScoreSubmission {
    userId?: number;
    username?: string;
    score: number;
}

export interface UserResponse {
    id: number;
    username: string;
    highScore: number;
}