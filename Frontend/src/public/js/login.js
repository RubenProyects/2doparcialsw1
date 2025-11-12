document.getElementById('login-form').addEventListener('submit', async function (e) {
    e.preventDefault();

    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    try {
        const response = await fetch(`${API_URL}/apis/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password }),
            credentials: 'include'
        });

        if (response.ok) {
            const data = await response.json();
            const payload = (data && data.data) ? data.data : data;
            console.log('✅ Login exitoso:', data);
            if (payload.token) {
                localStorage.setItem('authToken', data.token);
                localStorage.setItem('user', JSON.stringify(data.user));
                console.log('🔑 Token guardado en localStorage');
            }
            alert('Login exitoso');
            window.location.href = './dashboard.html'; 
        } else {
            const errorData = await response.json();
            if (errorData && (errorData.message === 'User already authenticated' || errorData.message === 'Usuario autenticado')) {
                // Si ya está autenticado, llevar al dashboard
                window.location.href = './dashboard.html';
                return;
            }
            alert(`Error en el login: ${errorData.message}`);
        }
    } catch (error) {
        console.error('Error en la solicitud:', error);
    }
});
