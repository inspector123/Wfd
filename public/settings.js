document.addEventListener('DOMContentLoaded', () => {
    const passwordContainer = document.getElementById('password-container');
    const settingsContainer = document.getElementById('settings-container');
    const passwordInput = document.getElementById('password-input');
    const submitPasswordBtn = document.getElementById('submit-password');
    const passwordError = document.getElementById('password-error');

    const defaultPathInput = document.getElementById('default-path-input');
    const saveSettingsBtn = document.getElementById('save-settings-btn');
    const settingsStatus = document.getElementById('settings-status');

    let sessionPassword = '';

    submitPasswordBtn.addEventListener('click', async () => {
        const password = passwordInput.value;
        const response = await fetch('/verify-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password }),
        });

        if (response.ok) {
            sessionPassword = password;
            passwordContainer.style.display = 'none';
            settingsContainer.style.display = 'block';
            loadCurrentSettings();
        } else {
            passwordError.textContent = 'Invalid password.';
        }
    });

    async function loadCurrentSettings() {
        const response = await fetch('/api/config');
        const config = await response.json();
        defaultPathInput.value = config.defaultPath;
    }

    saveSettingsBtn.addEventListener('click', async () => {
        const newPath = defaultPathInput.value;
        const response = await fetch('/api/config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: sessionPassword, defaultPath: newPath }),
        });

        const data = await response.json();
        if (response.ok) {
            settingsStatus.textContent = 'Settings saved successfully!';
            settingsStatus.className = 'success-message';
        } else {
            settingsStatus.textContent = data.message || 'Failed to save settings.';
            settingsStatus.className = 'error-message';
        }
    });
});