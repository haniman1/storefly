import { Response } from "express";
import { AuthenticateRequest } from "../middleware/auth.js";
import { prisma } from "../config/prisma.js";

const getMerchantStore = (merchantId: string) =>
  prisma.stores.findFirst({ where: { merchant_id: merchantId } });

export const createProduct = async (
  req: AuthenticateRequest,
  res: Response,
): Promise<void> => {
  try {
    const store = await getMerchantStore(req.user!.id);
    if (!store) {
      res.status(404).json({
        success: false,
        message: "You must create a store before adding products",
      });
      return;
    }

    const {
      name,
      description,
      price,
      compare_at_price,
      sku,
      stock = 0,
      category_id,
      images = [],
      variants = [],
      status = "active",
    } = req.body;

    if (!name || price === undefined) {
      res.status(400).json({
        success: false,
        message: "product name and price are required",
      });
      return;
    }
    const product = await prisma.products.create({
      data: {
        store_id: store.id,
        category_id: category_id ? Number(category_id) : null,
        name: name.trim(),
        description: description || "",
        price: Number(price),
        compare_at_price: compare_at_price ? Number(compare_at_price) : null,
        sku: sku?.trim() || null,
        stock: Number(stock) || 0,
        images: Array.isArray(images) ? images : [],
        variants: Array.isArray(variants) ? variants : [],
        status: status || "active",
      },
    });

    res.status(201).json({
      success: true,
      message: "Product created successfully",
      product,
    });
  } catch (error: any) {
    console.error("createProduct error:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to create product" });
  }
};

export const updateProduct = async (
  req: AuthenticateRequest,
  res: Response,
): Promise<void> => {
  try {
    const store = await getMerchantStore(req.user!.id);
    if (!store) {
      res.status(404).json({ success: false, message: "Store not found" });
      return;
    }

    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ success: false, message: "Invalid product ID" });
      return;
    }

    const existing = await prisma.products.findFirst({
      where: { id: productId, store_id: store.id },
    });

    if (!existing) {
      res.status(404).json({ success: false, message: "Product not found" });
      return;
    }

    const {
      name,
      description,
      price,
      compare_at_price,
      sku,
      stock,
      category_id,
      images,
      variants,
      status,
    } = req.body;

    const parsedPrice = price !== undefined ? Number(price) : undefined;
    if (parsedPrice !== undefined && Number.isNaN(parsedPrice)) {
      res.status(400).json({ success: false, message: "Invalid price value" });
      return;
    }

    const parsedStock = stock !== undefined ? Number(stock) : undefined;
    if (parsedStock !== undefined && Number.isNaN(parsedStock)) {
      res.status(400).json({ success: false, message: "Invalid stock value" });
      return;
    }

    const update = await prisma.products.update({
      where: { id: existing.id },
      data: {
        name: name !== undefined ? String(name).trim() : existing.name,
        description:
          description !== undefined
            ? String(description)
            : existing.description,
        price: parsedPrice !== undefined ? parsedPrice : existing.price,
        compare_at_price:
          compare_at_price === undefined
            ? existing.compare_at_price
            : compare_at_price === null || compare_at_price === ""
              ? null
              : Number(compare_at_price),
        sku:
          sku === undefined
            ? existing.sku
            : sku === null
              ? null
              : String(sku).trim() || null,
        stock: parsedStock !== undefined ? parsedStock : existing.stock,
        category_id:
          category_id === undefined
            ? existing.category_id
            : category_id === null || category_id === ""
              ? null
              : Number(category_id),
        images: Array.isArray(images)
          ? images
          : existing.images === null
            ? undefined
            : existing.images,
        variants: Array.isArray(variants)
          ? variants
          : existing.variants === null
            ? undefined
            : existing.variants,
        status: status !== undefined ? String(status) : existing.status,
      },
    });

    res.status(200).json({
      success: true,
      message: "Product updated successfully",
      product: update,
    });
  } catch (error: any) {
    console.error("updateProduct error:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to update product" });
  }
};

export const deleteProduct = async (
  req: AuthenticateRequest,
  res: Response,
): Promise<void> => {
  try {
    const store = await getMerchantStore(req.user!.id);
    if (!store) {
      res.status(404).json({ success: false, message: "Store not found" });
      return;
    }

    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ success: false, message: "Invalid product ID" });
      return;
    }

    const deleted = await prisma.products.deleteMany({
      where: {
        id: productId,
        store_id: store.id,
      },
    });

    if (deleted.count === 0) {
      res.status(404).json({ success: false, message: "Product not found" });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error: any) {
    console.error("deleteProduct error:", error);
    res
      .status(500)
      .json({ success: false, message: "Failed to delete product" });
  }
};
