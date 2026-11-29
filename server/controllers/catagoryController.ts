import type { Request, Response } from "express";
import type { AuthenticateRequest } from "../middleware/auth.js";
import { prisma } from "../config/prisma.js";

// Generate category slug
const generateSlug = (text: string): string =>
  text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^\w-]+/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

// Find merchant's store
const getStore = (merchantId: string) =>
  prisma.stores.findFirst({
    where: {
      merchant_id: merchantId,
    },
    select: {
      id: true,
    },
  });

// 1. Get all categories
export const getCategories = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { storeId, storeSlug } = req.query;

    let targetStoreId: number | null = null;

    // Find store using slug
    if (typeof storeSlug === "string" && storeSlug.trim()) {
      const store = await prisma.stores.findUnique({
        where: {
          slug: storeSlug.trim(),
        },
        select: {
          id: true,
        },
      });

      if (!store) {
        res.status(404).json({
          success: false,
          message: "Store not found",
        });
        return;
      }

      targetStoreId = store.id;
    }

    // Find store using ID
    else if (storeId !== undefined) {
      if (typeof storeId !== "string") {
        res.status(400).json({
          success: false,
          message: "Invalid store ID",
        });
        return;
      }

      const parsedId = Number(storeId);

      if (!Number.isInteger(parsedId) || parsedId <= 0) {
        res.status(400).json({
          success: false,
          message: "Invalid store ID",
        });
        return;
      }

      targetStoreId = parsedId;
    }

    // Check store ID
    if (targetStoreId === null) {
      res.status(400).json({
        success: false,
        message: "Store ID or slug is required",
      });
      return;
    }

    // Fetch categories
    const list = await prisma.categories.findMany({
      where: {
        store_id: targetStoreId,
      },
      include: {
        _count: {
          select: {
            products: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

    // Format response
    const categories = list.map(({ _count, ...rest }) => ({
      ...rest,
      product_count: _count.products,
    }));

    res.status(200).json({
      success: true,
      categories,
    });
  } catch (error) {
    console.error("Error fetching categories:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch categories",
    });
  }
};

// 2. Create category
export const createCategory = async (
  req: AuthenticateRequest,
  res: Response,
): Promise<void> => {
  try {
    // Check authentication
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    // Only merchants can create store categories
    if (req.user.role !== "merchant") {
      res.status(403).json({
        success: false,
        message: "Only merchants can create categories",
      });
      return;
    }

    // Find merchant store
    const store = await getStore(req.user.id);

    if (!store) {
      res.status(404).json({
        success: false,
        message: "Store not found",
      });
      return;
    }

    // Get category name
    const { name } = req.body as { name?: unknown };

    if (typeof name !== "string" || !name.trim()) {
      res.status(400).json({
        success: false,
        message: "Category name is required",
      });
      return;
    }

    const categoryName = name.trim();
    const slug = generateSlug(categoryName);

    if (!slug) {
      res.status(400).json({
        success: false,
        message: "Invalid category name",
      });
      return;
    }

    // Create category
    const category = await prisma.categories.create({
      data: {
        name: categoryName,
        slug,
        store_id: store.id,
      },
    });

    res.status(201).json({
      success: true,
      message: "Category created successfully",
      category,
    });
  } catch (error) {
    console.error("Create category error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create category",
    });
  }
};

// 3. Delete category
export const deleteCategory = async (
  req: AuthenticateRequest,
  res: Response,
): Promise<void> => {
  try {
    // Check authentication
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    // Only merchants can delete store categories
    if (req.user.role !== "merchant") {
      res.status(403).json({
        success: false,
        message: "Only merchants can delete categories",
      });
      return;
    }

    // Find merchant store
    const store = await getStore(req.user.id);

    if (!store) {
      res.status(404).json({
        success: false,
        message: "Store not found",
      });
      return;
    }

    // Validate category ID
    const categoryId = Number(req.params.id);

    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      res.status(400).json({
        success: false,
        message: "Invalid category ID",
      });
      return;
    }

    // Delete only if category belongs to this merchant's store
    const result = await prisma.categories.deleteMany({
      where: {
        id: categoryId,
        store_id: store.id,
      },
    });

    // Check whether a category was deleted
    if (result.count === 0) {
      res.status(404).json({
        success: false,
        message: "Category not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Category deleted successfully",
    });
  } catch (error) {
    console.error("Delete category error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete category",
    });
  }
};
