document.addEventListener('DOMContentLoaded', function() {
    // DOM Elements
    const form = document.getElementById('conversionForm');
    const fromCurrencySelect = document.getElementById('from_currency');
    const toCurrencySelect = document.getElementById('to_currency');
    const amountInput = document.getElementById('amount');
    const convertButton = document.getElementById('convertButton');
    const swapButton = document.getElementById('swapCurrencies');
    const resultCard = document.getElementById('result');
    const loadingElement = document.getElementById('loading');
    const errorElement = document.getElementById('error');
    const closeResultButton = document.getElementById('closeResult');
    const apiStatusElement = document.querySelector('#apiStatus .status-dot');
    const apiStatusText = document.querySelector('#apiStatus span:nth-child(2)');

    // Popular currencies (will be populated from API)
    const popularCurrencies = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF', 'CNY', 'INR'];

    // Initialize application
    async function initApp() {
        try {
            updateAPIStatus('loading');
            
            // Load currencies
            await loadCurrencies();
            
            // Set default values
            setDefaultCurrencies();
            
            // Set up event listeners
            setupEventListeners();
            
            // Check API status
            await checkAPIStatus();
            
            updateAPIStatus('operational');
            
        } catch (error) {
            console.error('Initialization error:', error);
            updateAPIStatus('error');
            showError('Failed to initialize application. Please refresh the page.');
        }
    }

    // Load available currencies
    async function loadCurrencies() {
        try {
            const response = await fetch('/api/currencies');
            const data = await response.json();
            
            const currencies = data.currencies || popularCurrencies;
            
            // Clear existing options
            fromCurrencySelect.innerHTML = '<option value="">Select currency</option>';
            toCurrencySelect.innerHTML = '<option value="">Select currency</option>';
            
            // Add popular currencies first
            popularCurrencies.forEach(currency => {
                if (currencies.includes(currency)) {
                    const option1 = createCurrencyOption(currency);
                    const option2 = createCurrencyOption(currency);
                    fromCurrencySelect.appendChild(option1);
                    toCurrencySelect.appendChild(option2);
                }
            });
            
            // Add separator
            addSeparator(fromCurrencySelect);
            addSeparator(toCurrencySelect);
            
            // Add all other currencies
            currencies.forEach(currency => {
                if (!popularCurrencies.includes(currency)) {
                    const option1 = createCurrencyOption(currency);
                    const option2 = createCurrencyOption(currency);
                    fromCurrencySelect.appendChild(option1);
                    toCurrencySelect.appendChild(option2);
                }
            });
            
        } catch (error) {
            console.error('Error loading currencies:', error);
            // Fallback to popular currencies
            loadFallbackCurrencies();
        }
    }

    function createCurrencyOption(currency) {
        const option = document.createElement('option');
        option.value = currency;
        option.textContent = currency;
        
        // Add flag emoji if available
        const flag = getFlagEmoji(currency);
        if (flag) {
            option.textContent = `${flag} ${currency}`;
        }
        
        return option;
    }

    function addSeparator(selectElement) {
        const separator = document.createElement('option');
        separator.disabled = true;
        separator.textContent = '──────────';
        selectElement.appendChild(separator);
    }

    function loadFallbackCurrencies() {
        popularCurrencies.forEach(currency => {
            const option1 = createCurrencyOption(currency);
            const option2 = createCurrencyOption(currency);
            fromCurrencySelect.appendChild(option1);
            toCurrencySelect.appendChild(option2);
        });
    }

    function getFlagEmoji(currencyCode) {
        // Map currency codes to country codes for flag emojis
        const countryMap = {
            'USD': 'US', 'EUR': 'EU', 'GBP': 'GB', 'JPY': 'JP',
            'CAD': 'CA', 'AUD': 'AU', 'CHF': 'CH', 'CNY': 'CN',
            'INR': 'IN'
        };
        
        const countryCode = countryMap[currencyCode];
        if (countryCode) {
            return countryCode.toUpperCase().replace(/./g, 
                char => String.fromCodePoint(char.charCodeAt(0) + 127397)
            );
        }
        return '';
    }

    function setDefaultCurrencies() {
        fromCurrencySelect.value = 'USD';
        toCurrencySelect.value = 'EUR';
        amountInput.value = '100';
    }

    function setupEventListeners() {
        // Form submission
        form.addEventListener('submit', handleConversion);
        
        // Swap currencies
        swapButton.addEventListener('click', swapCurrencies);
        
        // Close result
        closeResultButton.addEventListener('click', () => {
            resultCard.classList.add('hidden');
        });
        
        // Input validation
        amountInput.addEventListener('input', validateAmount);
        fromCurrencySelect.addEventListener('change', validateForm);
        toCurrencySelect.addEventListener('change', validateForm);
        
        // Real-time validation
        form.addEventListener('input', validateForm);
    }

    function validateAmount() {
        const value = parseFloat(amountInput.value);
        if (value <= 0) {
            amountInput.setCustomValidity('Amount must be greater than 0');
        } else {
            amountInput.setCustomValidity('');
        }
    }

    function validateForm() {
        const isValid = form.checkValidity();
        convertButton.disabled = !isValid;
        return isValid;
    }

    function swapCurrencies() {
        const fromValue = fromCurrencySelect.value;
        const toValue = toCurrencySelect.value;
        
        fromCurrencySelect.value = toValue;
        toCurrencySelect.value = fromValue;
        
        validateForm();
        
        // Trigger conversion if form is valid
        if (validateForm() && amountInput.value) {
            handleConversion(new Event('submit'));
        }
    }

    async function handleConversion(event) {
        event.preventDefault();
        
        if (!validateForm()) {
            showError('Please fill in all fields correctly.');
            return;
        }
        
        try {
            // Show loading, hide previous result and error
            loadingElement.classList.remove('hidden');
            resultCard.classList.add('hidden');
            errorElement.classList.add('hidden');
            
            convertButton.disabled = true;
            convertButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Converting...</span>';
            
            const requestData = {
                from_currency: fromCurrencySelect.value,
                to_currency: toCurrencySelect.value,
                amount: parseFloat(amountInput.value)
            };
            
            const response = await fetch('/api/convert', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestData)
            });
            
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.detail || 'Conversion failed');
            }
            
            const data = await response.json();
            
            // Update UI with result
            updateResultUI(data);
            
            // Hide loading, show result
            loadingElement.classList.add('hidden');
            resultCard.classList.remove('hidden');
            
        } catch (error) {
            console.error('Conversion error:', error);
            showError(error.message || 'Failed to convert currency. Please try again.');
            resultCard.classList.add('hidden');
        } finally {
            convertButton.disabled = false;
            convertButton.innerHTML = '<i class="fas fa-sync-alt"></i><span>Convert Currency</span>';
        }
    }

    function updateResultUI(data) {
        // Update amount displays
        document.getElementById('originalAmount').textContent = 
            formatCurrency(data.original_amount, data.from_currency);
        document.getElementById('fromCurrencyDisplay').textContent = data.from_currency;
        
        document.getElementById('convertedAmount').textContent = 
            formatCurrency(data.converted_amount, data.to_currency);
        document.getElementById('toCurrencyDisplay').textContent = data.to_currency;
        
        // Update details
        document.getElementById('exchangeRate').textContent = 
            `1 ${data.from_currency} = ${data.rate.toFixed(6)} ${data.to_currency}`;
        document.getElementById('lastUpdated').textContent = formatDate(data.last_updated);
        
        // Calculate cache expiry (1 hour from now)
        const expiryDate = new Date();
        expiryDate.setHours(expiryDate.getHours() + 1);
        document.getElementById('cacheExpiry').textContent = formatDate(expiryDate.toISOString());
    }

    function formatCurrency(amount, currency) {
        return new Intl.NumberFormat('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 4
        }).format(amount);
    }

    function formatDate(dateString) {
        if (!dateString) return 'Unknown';
        
        const date = new Date(dateString);
        return date.toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            timeZoneName: 'short'
        });
    }

    function showError(message) {
        errorElement.classList.remove('hidden');
        document.getElementById('errorMessage').textContent = message;
        loadingElement.classList.add('hidden');
    }

    async function checkAPIStatus() {
        try {
            const response = await fetch('/health');
            if (!response.ok) throw new Error('API not responding');
            
            const data = await response.json();
            return data.status === 'healthy';
        } catch (error) {
            console.error('API status check failed:', error);
            return false;
        }
    }

    function updateAPIStatus(status) {
        apiStatusElement.className = 'status-dot';
        
        switch(status) {
            case 'operational':
                apiStatusElement.classList.add('operational');
                apiStatusText.textContent = 'Operational';
                break;
            case 'loading':
                apiStatusText.textContent = 'Loading...';
                break;
            case 'error':
                apiStatusElement.classList.add('error');
                apiStatusText.textContent = 'Service Disrupted';
                break;
        }
    }

    // Auto-refresh API status every 30 seconds
    setInterval(async () => {
        const isHealthy = await checkAPIStatus();
        updateAPIStatus(isHealthy ? 'operational' : 'error');
    }, 30000);

    // Initialize the application
    initApp();
});