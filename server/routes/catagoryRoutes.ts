import { Router } from "express";
import {
  createCategory,
  deleteCategory,
  getCategories,
} from "../controllers/catagoryController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const catagoryRouter = Router();

//public customer can view catagory
catagoryRouter.get("/", getCategories);

//merchant can manage catagories
catagoryRouter.post(
  "/",
  requireAuth,
  requireRole(["merchant"]),
  createCategory,
);

catagoryRouter.delete(
  "/",
  requireAuth,
  requireRole(["merchant"]),
  deleteCategory,
);

export default catagoryRouter;
