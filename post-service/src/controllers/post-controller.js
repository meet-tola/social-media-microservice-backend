const Post = require("../models/Post");
const logger = require("../utils/logger");
const { validateCreatePost } = require("../utils/valiation");

// Invalidate cache
async function invalidatePostCache(req, postId) {
  // Delete single post cache
  await req.redisClient.del(`post:${postId}`);

  // Delete paginated posts cache
  const keys = await req.redisClient.keys("posts:*");

  if (keys.length > 0) {
    await req.redisClient.del(keys);
  }
}

// Create Post
const createPost = async (req, res) => {
  logger.info("Create post endpoint hit");

  try {
    // Validate request body
    const { error } = validateCreatePost(req.body);

    if (error) {
      logger.warn("Validation error", error.details[0].message);

      return res.status(400).json({
        success: false,
        message: error.details[0].message,
      });
    }

    const { content, mediaIds } = req.body;

    const newlyCreatedPost = new Post({
      user: req.user.userId,
      content,
      mediaIds: mediaIds || [],
    });

    await newlyCreatedPost.save();

    // Clear cache
    await invalidatePostCache(req, newlyCreatedPost._id);

    logger.info("Post created successfully");

    return res.status(201).json({
      success: true,
      message: "Post created successfully",
      post: newlyCreatedPost,
    });
  } catch (error) {
    logger.error("Error creating post", error);

    return res.status(500).json({
      success: false,
      message: "Error creating post",
    });
  }
};

// Get All Posts
const getAllPosts = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;

    const startIndex = (page - 1) * limit;

    // Better cache naming
    const cacheKey = `posts:${page}:${limit}`;

    // Check cache first
    const cachedPosts = await req.redisClient.get(cacheKey);

    if (cachedPosts) {
      logger.info("Fetching posts from Redis cache");

      return res.json(JSON.parse(cachedPosts));
    }

    // Fetch from DB
    const posts = await Post.find({})
      .sort({ createdAt: -1 })
      .skip(startIndex)
      .limit(limit);

    const totalNoOfPosts = await Post.countDocuments();

    const result = {
      posts,
      currentPage: page,
      totalPages: Math.ceil(totalNoOfPosts / limit),
      totalPosts: totalNoOfPosts,
    };

    // Save to Redis
    await req.redisClient.setex(
      cacheKey,
      300,
      JSON.stringify(result)
    );

    logger.info("Fetching posts from database");

    return res.json(result);
  } catch (error) {
    logger.error("Error getting all posts", error);

    return res.status(500).json({
      success: false,
      message: "Error getting all posts",
    });
  }
};

// Get Single Post
const getPost = async (req, res) => {
  try {
    const postId = req.params.id;

    const cacheKey = `post:${postId}`;

    // Check cache
    const cachedPost = await req.redisClient.get(cacheKey);

    if (cachedPost) {
      logger.info("Fetching single post from Redis cache");

      return res.json(JSON.parse(cachedPost));
    }

    // Fetch from DB
    const singlePostDetailsById = await Post.findById(postId);

    if (!singlePostDetailsById) {
      return res.status(404).json({
        success: false,
        message: "Post not found",
      });
    }

    // Save to Redis
    await req.redisClient.setex(
      cacheKey,
      3600,
      JSON.stringify(singlePostDetailsById)
    );

    logger.info("Fetching single post from database");

    return res.json(singlePostDetailsById);
  } catch (error) {
    logger.error("Error getting post", error);

    return res.status(500).json({
      success: false,
      message: "Error getting post",
    });
  }
};

// Delete Post
const deletePost = async (req, res) => {
  try {
    const postId = req.params.id;

    // Find and delete only if user owns the post
    const deletedPost = await Post.findOneAndDelete({
      _id: postId,
      user: req.user.userId,
    });

    // If post not found or unauthorized
    if (!deletedPost) {
      return res.status(404).json({
        success: false,
        message: "Post not found or unauthorized",
      });
    }

    // Clear cache
    await invalidatePostCache(req, postId);

    logger.info(`Post deleted successfully: ${postId}`);

    return res.status(200).json({
      success: true,
      message: "Post deleted successfully",
    });
  } catch (error) {
    logger.error("Error deleting post", error);

    return res.status(500).json({
      success: false,
      message: "Error deleting post",
    });
  }
};

module.exports = {
  createPost,
  getAllPosts,
  getPost,
  deletePost,
};