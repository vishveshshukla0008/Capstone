import express from 'express';
import morgan from 'morgan';
import fs from 'fs';
import path from 'path';

const app = express();
const WORKING_DIR = path.resolve('/workspace');

app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 🔒 Safe path helper
const getSafePath = (file) => {
    const safeFile = path
        .normalize(file)
        .replace(/^(\.\.(\/|\\|$))+/, '')
        .replace(/^\/+/, '');

    return path.join(WORKING_DIR, safeFile);
};

// ========================
// LIST FILES
// ========================
app.get("/list-files", async (req, res) => {
    try {
        const listFiles = async (dir, baseDir) => {
            const entries = await fs.promises.readdir(dir, { withFileTypes: true });
            let files = [];

            for (const entry of entries) {
                const fullPath = path.join(dir, entry.name);
                const relativePath = path.relative(baseDir, fullPath);

                if (entry.isDirectory() && ['node_modules', '.git', 'dist'].includes(entry.name)) {
                    continue;
                }

                if (entry.isDirectory()) {
                    files.push(...await listFiles(fullPath, baseDir));
                } else {
                    files.push(relativePath);
                }
            }

            return files;
        };

        const files = await listFiles(WORKING_DIR, WORKING_DIR);

        res.json({ message: "success", files });

    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ========================
// READ FILES
// ========================
app.get("/read-files", async (req, res) => {
    try {
        const files = req.query.files;

        if (!files) {
            return res.status(400).json({ message: "files query required" });
        }

        const fileList = files.split(',');

        const results = await Promise.all(fileList.map(async (file) => {
            const filePath = getSafePath(file);

            try {
                const content = await fs.promises.readFile(filePath, 'utf-8');
                return { [file]: content };
            } catch (err) {
                return { [file]: err.message };
            }
        }));

        res.json({ files: results });

    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ========================
// UPDATE FILES
// ========================
app.patch("/update-files", async (req, res) => {
    try {
        const updates = req.body.updates;

        if (!Array.isArray(updates)) {
            return res.status(400).json({
                message: "updates must be an array"
            });
        }

        const results = await Promise.all(updates.map(async ({ file, content }) => {
            const filePath = getSafePath(file);

            try {
                await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
                await fs.promises.writeFile(filePath, content, 'utf-8');

                // verify write
                const verify = await fs.promises.readFile(filePath, 'utf-8');

                return {
                    file,
                    status: verify === content ? "updated" : "mismatch"
                };

            } catch (err) {
                console.error("UPDATE ERROR:", err);
                return {
                    file,
                    status: "error",
                    message: err.message
                };
            }
        }));

        res.json({
            message: "update complete",
            results
        });

    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// ========================
// CREATE FILES
// ========================
app.post("/create-files", async (req, res) => {
    try {
        const files = req.body.files;

        if (!Array.isArray(files)) {
            return res.status(400).json({ message: "files must be array" });
        }

        const results = await Promise.all(files.map(async ({ file, content }) => {
            const filePath = getSafePath(file);

            try {
                await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
                await fs.promises.writeFile(filePath, content, 'utf-8');

                return { file, status: "created" };
            } catch (err) {
                return { file, status: "error", message: err.message };
            }
        }));

        res.json({ results });

    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

export default app;