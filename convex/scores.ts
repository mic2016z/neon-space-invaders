import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const submitScore = mutation({
  args: {
    playerName: v.string(),
    score: v.number(),
    level: v.number(),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("scores", {
      playerName: args.playerName,
      score: args.score,
      level: args.level,
      createdAt: Date.now(),
    });
  },
});

export const getTopScores = query({
  args: {},
  handler: async (ctx) => {
    const scores = await ctx.db
      .query("scores")
      .withIndex("by_score")
      .order("desc")
      .take(10);
    return scores;
  },
});
