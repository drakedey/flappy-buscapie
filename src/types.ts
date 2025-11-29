export interface LeaderboardEntry {
    username: string;
    score: number;
    rank?: number; // We will calculate this
}

export interface ScoreSubmission {
    username: string;
    score: number;
}