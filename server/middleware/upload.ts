import multer from "multer";

const storage = multer.memoryStorage();

const maxFileSize = 10 * 1024 * 1024; // 10 MB

export const upload = multer({
  storage,
  limits: { fileSize: maxFileSize },
});
