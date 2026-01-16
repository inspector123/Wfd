document.addEventListener('DOMContentLoaded', async () => {
    const passwordContainer = document.getElementById('password-container');
    const appContainer = document.getElementById('app-container');
    const passwordInput = document.getElementById('password-input');
    const submitPasswordBtn = document.getElementById('submit-password');
    const passwordError = document.getElementById('password-error');
    const showPasswordCheckbox = document.getElementById('show-password-checkbox');

    const destinationInput = document.getElementById('destination-input');
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const statusMessage = document.getElementById('status-message');
    const fullPathCheckbox = document.getElementById('full-path-checkbox');

    let sessionPassword = '';
    let currentDestination = '';

    // 0. Check if password is set
    try {
        const response = await fetch('/password-status');
        const data = await response.json();
        if (!data.passwordIsSet) {
            passwordContainer.innerHTML = '<h1>Password not set</h1><p>Please go to <a href="/admin.html">/admin.html</a> to set a password.</p>';
            return;
        }
    } catch (error) {
        passwordError.textContent = 'Error connecting to the server.';
        return;
    }


    // 1. Password Verification
    submitPasswordBtn.addEventListener('click', verifyPassword);
    passwordInput.addEventListener('keyup', (e) => {
        if (e.key === 'Enter') {
            verifyPassword();
        }
    });

    showPasswordCheckbox.addEventListener('change', () => {
        if (showPasswordCheckbox.checked) {
            passwordInput.type = 'text';
        } else {
            passwordInput.type = 'password';
        }
    });

    async function verifyPassword() {
        const password = passwordInput.value;
        if (!password) {
            passwordError.textContent = 'Please enter a password.';
            return;
        }

        try {
            const response = await fetch('/verify-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password }),
            });

            if (response.ok) {
                sessionPassword = password;
                passwordContainer.style.display = 'none';
                appContainer.style.display = 'block';
                loadDefaultPath();
            } else {
                const data = await response.json();
                passwordError.textContent = data.message || 'Incorrect password.';
            }
        } catch (error) {
            passwordError.textContent = 'Error connecting to the server.';
        }
    }

    async function loadDefaultPath() {
        try {
            const response = await fetch('/api/config');
            const config = await response.json();
            destinationInput.value = config.defaultPath;
            currentDestination = config.defaultPath;
        } catch (error) {
            console.error('Could not load default path', error);
        }
    }

    // 2. File Upload Logic
    dropZone.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
        const files = e.target.files;
        if (files.length > 0) {
            uploadFiles(files);
        }
    });

    // Drag and Drop events
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            uploadFiles(files);
        }
    });

    const progressContainer = document.getElementById('progress-container');
    const progressBar = document.getElementById('progress-bar');

    async function uploadFiles(files) {
        const destination = destinationInput.value.trim();
        currentDestination = destination;
        const formData = new FormData();

        formData.append('password', sessionPassword);
        if (destination) {
            formData.append('destination', destination);
        }

        for (const file of files) {
            formData.append('files', file);
        }

        setStatus(`Uploading ${files.length} files...`, 'normal');
        progressContainer.style.display = 'block';
        progressBar.style.width = '0%';
        progressBar.textContent = '0%';

        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/upload', true);

        xhr.upload.addEventListener('progress', (e) => {
            if (e.lengthComputable) {
                const percentComplete = Math.round((e.loaded / e.total) * 100);
                progressBar.style.width = percentComplete + '%';
                progressBar.textContent = percentComplete + '%';
            }
        });

        xhr.onload = () => {
            progressContainer.style.display = 'none';
            const data = JSON.parse(xhr.responseText);
            if (xhr.status === 200 && data.success) {
                setStatus(data.message, 'success', data.filenames);
            } else {
                setStatus(data.message || 'An unknown error occurred.', 'error');
            }
        };

        xhr.onerror = () => {
            progressContainer.style.display = 'none';
            setStatus('Error connecting to the server.', 'error');
        };

        xhr.send(formData);

        fileInput.value = '';
    }

    function setStatus(message, type, filenames = []) {
        statusMessage.innerHTML = ''; // Clear previous content
        statusMessage.className = type === 'error' ? 'error-message' : (type === 'success' ? 'success-message' : '');

        const messageNode = document.createElement('p');
        messageNode.textContent = message;
        statusMessage.appendChild(messageNode);

        if (type === 'success' && filenames.length > 0) {
            const useFullPath = fullPathCheckbox.checked;
            const getPath = (filename) => {
                if (useFullPath && currentDestination) {
                    return currentDestination + '/' + filename;
                }
                return filename;
            };

            if (filenames.length > 1) {
                const copyAllButton = document.createElement('button');
                copyAllButton.textContent = 'Copy All Filenames';
                copyAllButton.className = 'copy-all-btn';
                copyAllButton.addEventListener('click', () => {
                    const allFilenames = filenames.map(getPath).join('\n');
                    copyToClipboard(allFilenames, copyAllButton);
                });
                statusMessage.appendChild(copyAllButton);
            }

            const list = document.createElement('ul');
            filenames.forEach(filename => {
                const listItem = document.createElement('li');
                const link = document.createElement('span');
                const displayPath = getPath(filename);
                link.textContent = displayPath;
                link.className = 'copy-link';

                link.addEventListener('click', () => {
                    copyToClipboard(displayPath, link);
                });

                listItem.appendChild(link);
                list.appendChild(listItem);
            });
            statusMessage.appendChild(list);
        }
    }

    function copyToClipboard(text, element) {
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text).then(() => {
                showCopiedFeedback(element, text);
            }).catch(err => {
                console.error('Modern clipboard copy failed:', err);
            });
        } else {
            const textArea = document.createElement('textarea');
            textArea.value = text;
            textArea.style.position = 'absolute';
            textArea.style.left = '-9999px';
            document.body.appendChild(textArea);
            textArea.select();
            try {
                document.execCommand('copy');
                showCopiedFeedback(element, text);
            } catch (err) {
                console.error('Fallback copy failed:', err);
            }
            document.body.removeChild(textArea);
        }
    }

    function showCopiedFeedback(element, originalText) {
        const originalColor = element.style.color;
        element.textContent = 'Copied!';
        element.style.color = '#28a745'; // Success green
        setTimeout(() => {
            element.textContent = originalText;
            element.style.color = originalColor;
        }, 1500);
    }
});
