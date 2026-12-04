import "dotenv/config";
import express, { Request, Response } from "express";
import cors from "cors";
import catagoryRouter from "./routes/catagoryRoutes.js";
import uploadRouter from "./routes/uploadRoute.js";
import storeRouter from "./routes/storeRoute.js";
import productRouter from "./routes/productRoutes.js";

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));

const port = process.env.PORT || 3000;

app.get("/", (req: Request, res: Response) => {
  res.send("Server is Live!");
});

//api routes

app.use("/api/catagories", catagoryRouter);
app.use("/api/upload", uploadRouter);
app.use("/api/stores", storeRouter);
app.use("/api/products", productRouter);

app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});
