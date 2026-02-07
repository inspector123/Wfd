const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcrypt');

const app = express();
const port = 33000;
const saltRounds = 10;
const passwordFile = path.join(__dirname, '.password');
const configFile = path.join(__dirname, 'config.json');

// --- CONFIGURATION ---
let config = {
    defaultPath: path.join(__dirname, 'uploads')
};

if (fs.existsSync(configFile)) {
    try {
        config = JSON.parse(fs.readFileSync(configFile, 'utf8'));
    } catch (e) {
        console.error('Error reading config file, using defaults.', e);
    }
} else {
    fs.writeFileSync(configFile, JSON.stringify(config, null, 4));
}


app.use(express.json());
app.use(express.static('public'));

// --- PASSWORD LOGIC ---

let passwordIsSet = fs.existsSync(passwordFile);

if (!passwordIsSet) {
    console.log('No password set. Please go to /admin.html to set a password.');
}

app.get('/admin', (req, res) => {
    if (passwordIsSet) {
        res.redirect('/');
    } else {
        res.sendFile(path.join(__dirname, 'public', 'admin.html'));
    }
});

app.post('/set-password', async (req, res) => {
    if (passwordIsSet) {
        return res.status(403).json({ success: false, message: 'Password already set.' });
    }
    try {
        const { password } = req.body;
        const hash = await bcrypt.hash(password, saltRounds);
        fs.writeFileSync(passwordFile, hash);
        passwordIsSet = true;
        res.status(200).json({ success: true, message: 'Password set successfully.' });
    } catch (error) {
        console.error('Error setting password:', error);
        res.status(500).json({ success: false, message: 'Error setting password.' });
    }
});

async function verifyPassword(password) {
    if (!passwordIsSet) {
        return true; // No password set, so allow access
    }
    if (!password) return false;
    const hash = fs.readFileSync(passwordFile, 'utf8');
    return await bcrypt.compare(password, hash);
}

// Password verification endpoint
app.post('/verify-password', async (req, res) => {
    const { password } = req.body;
    const isValid = await verifyPassword(password);
    if (isValid) {
        res.status(200).json({ success: true });
    } else {
        res.status(401).json({ success: false, message: 'Invalid password' });
    }
});

// --- API ENDPOINTS ---
app.get('/api/config', (req, res) => {
    res.json({ defaultPath: config.defaultPath });
});

app.post('/api/config', async (req, res) => {
    const { password, defaultPath } = req.body;
    if (!await verifyPassword(password)) {
        return res.status(401).json({ success: false, message: 'Invalid password' });
    }

    try {
        config.defaultPath = defaultPath;
        fs.writeFileSync(configFile, JSON.stringify(config, null, 4));
        res.status(200).json({ success: true, message: 'Configuration updated successfully' });
    } catch (error) {
        console.error('Error saving config:', error);
        res.status(500).json({ success: false, message: 'Error saving configuration' });
    }
});




const os = require('os');

// --- FILE UPLOAD ---

// Use a temporary directory for initial uploads
const upload = multer({ dest: os.tmpdir() }).array('files');

// File upload endpoint
app.post('/upload', (req, res) => {
    upload(req, res, async (err) => {
        if (err) {
            console.error('Upload error:', err.message);
            return res.status(500).json({ success: false, message: `Upload failed: ${err.message}` });
        }

        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ success: false, message: 'No files were uploaded.' });
        }

        const { password, destination } = req.body;
        const isValid = await verifyPassword(password);

        if (!isValid) {
            // Clean up the temporary files
            req.files.forEach(file => {
                fs.unlink(file.path, (unlinkErr) => {
                    if (unlinkErr) console.error('Error deleting temp file after failed auth:', unlinkErr);
                });
            });
            return res.status(401).json({ success: false, message: 'Invalid password.' });
        }

        const finalDestination = destination || config.defaultPath;
        const destPath = path.resolve(finalDestination);

        try {
            await fs.promises.mkdir(destPath, { recursive: true });
            
            const promises = req.files.map(file => {
                const decodedName = decodeURIComponent(file.originalname);
                const finalPath = path.join(destPath, decodedName);
                return fs.promises.rename(file.path, finalPath);
            });

            const filenames = req.files.map(file => decodeURIComponent(file.originalname));
            await Promise.all(promises);

            console.log('Uploaded files:', filenames);

            res.status(200).json({
                success: true,
                message: `${req.files.length} files uploaded successfully!`,
                filenames: filenames
            });
        } catch (moveError) {
            console.error('Error moving files:', moveError);
            // Attempt to clean up the temporary files
            req.files.forEach(file => {
                fs.unlink(file.path, (unlinkErr) => {
                    if (unlinkErr) console.error('Error deleting temp file after move error:', unlinkErr);
                });
            });
            res.status(500).json({ success: false, message: 'Error saving files.' });
        }
    });
});

app.get('/password-status', (req, res) => {
    res.json({ passwordIsSet });
});

app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening at http://0.0.0.0:${port}`);
    console.log(`Default upload directory is ${config.defaultPath}`);
});
