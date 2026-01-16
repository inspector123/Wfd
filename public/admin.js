const passwordForm = document.getElementById('password-form');
const passwordInput = document.getElementById('password');
const showPasswordCheckbox = document.getElementById('show-password-checkbox');

showPasswordCheckbox.addEventListener('change', () => {
    if (showPasswordCheckbox.checked) {
        passwordInput.type = 'text';
    } else {
        passwordInput.type = 'password';
    }
});

passwordForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = passwordInput.value;
    const response = await fetch('/set-password', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ password })
    });
    if (response.ok) {
        alert('Password set successfully');
        window.location.href = '/';
    } else {
        const data = await response.json();
        alert(data.message || 'Failed to set password');
    }
});
