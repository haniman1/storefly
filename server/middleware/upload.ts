import multer, { FileFilterCallback } from "multer";

const storage = multer.memoryStorage();

const maxFileSize = 10 * 1024 * 1024; // 10 MB

const fileFilter = (
  req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
): void => {
  if (file.mimetype.startsWith("image/")) {
    cb(null, true);
  } else {
    cb(new Error("Invalid file type. Only image files are allowed!"));
  }
};

export const upload = multer({
  storage,
  limits: { fileSize: maxFileSize },
});
