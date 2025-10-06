document.addEventListener('DOMContentLoaded', () => {
    // --- عناصر DOM ---
    const form = document.getElementById('multiStepForm');
    const steps = document.querySelectorAll('.form-step');
    const progressSteps = document.querySelectorAll('.step');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const submitBtn = document.getElementById('submitBtn');
    const successScreen = document.getElementById('successScreen');
    const formContainer = document.querySelector('.form-container');

    let currentStep = 1;

    // --- الخريطة ---
    let map;
    let marker;
    function initMap() {
        map = L.map('map').setView([30.0444, 31.2357], 13); // إحداثيات القاهرة افتراضياً
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(map);

        map.on('click', function(e) {
            if (marker) {
                map.removeLayer(marker);
            }
            marker = L.marker([e.latlng.lat, e.latlng.lng]).addTo(map);
            document.getElementById('coordinates').value = `${e.latlng.lat}, ${e.latlng.lng}`;
        });
    }
    if (document.getElementById('map')) {
        initMap();
    }

    // --- رفع الملفات ---
    const dropArea = document.getElementById('dropArea');
    const photoInput = document.getElementById('photoInput');
    const imagePreview = document.getElementById('imagePreview');
    let uploadedFile = null;

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropArea.addEventListener(eventName, preventDefaults, false);
    });
    function preventDefaults(e) { e.preventDefault(); e.stopPropagation(); }
    
    ['dragenter', 'dragover'].forEach(eventName => {
        dropArea.addEventListener(eventName, () => dropArea.classList.add('dragover'), false);
    });
    ['dragleave', 'drop'].forEach(eventName => {
        dropArea.addEventListener(eventName, () => dropArea.classList.remove('dragover'), false);
    });

    dropArea.addEventListener('drop', handleDrop, false);
    function handleDrop(e) {
        const dt = e.dataTransfer;
        const files = dt.files;
        handleFiles(files);
    }
    
    photoInput.addEventListener('change', () => handleFiles(this.files));

    function handleFiles(files) {
        if (files.length > 0) {
            uploadedFile = files[0];
            const reader = new FileReader();
            reader.onload = (e) => {
                imagePreview.innerHTML = `<img src="${e.target.result}" alt="Image Preview">`;
                validateCurrentStep();
            };
            reader.readAsDataURL(uploadedFile);
        }
    }

    // --- منطق المراحل ---
    function showStep(step) {
        steps.forEach((s, index) => {
            s.classList.toggle('active', index + 1 === step);
        });
        progressSteps.forEach((p, index) => {
            p.classList.toggle('active', index + 1 <= step);
        });
        prevBtn.disabled = step === 1;
        nextBtn.style.display = step === steps.length ? 'none' : 'block';
        submitBtn.style.display = step === steps.length ? 'block' : 'none';
    }

    function validateCurrentStep() {
        const currentStepElement = document.getElementById(`step${currentStep}`);
        const inputs = currentStepElement.querySelectorAll('input[required], select[required]');
        let isValid = true;

        inputs.forEach(input => {
            const parent = input.closest('.input-group');
            if (input.value.trim() === '') {
                isValid = false;
                parent.classList.remove('valid');
            } else {
                parent.classList.add('valid');
            }
        });

        // التحقق الخاص بالمرحلة 3 (الصورة)
        if (currentStep === 3 && !uploadedFile) {
            isValid = false;
        }

        return isValid;
    }

    nextBtn.addEventListener('click', () => {
        if (validateCurrentStep()) {
            currentStep++;
            showStep(currentStep);
        } else {
            alert('يرجى ملء جميع الحقول المطلوبة في هذه الخطوة.');
        }
    });

    prevBtn.addEventListener('click', () => {
        currentStep--;
        showStep(currentStep);
    });

    // --- منطق المصروفات ---
    const studyYearSelect = document.getElementById('studyYear');
    const feesInput = document.getElementById('fees');
    studyYearSelect.addEventListener('change', () => {
        const year = studyYearSelect.value;
        if (year === 'الأول الإعدادي' || year === 'الثاني الإعدادي') {
            feesInput.value = '400';
        } else if (year === 'الثالث الإعدادي') {
            feesInput.value = '300';
        } else {
            feesInput.value = '';
        }
        validateCurrentStep();
    });

    // --- إرسال النموذج ---
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validateCurrentStep()) {
            alert('يرجى التأكد من رفع الصورة.');
            return;
        }

        const formData = new FormData(form);
        if (uploadedFile) {
            formData.append('studentPhoto', uploadedFile);
        }

        // إظهار شاشة التحميل
        document.querySelector('.loader-wrapper').style.display = 'flex';

        try {
            const response = await fetch('/api/register', {
                method: 'POST',
                body: formData
            });
            const result = await response.json();

            if (result.success) {
                document.getElementById('trackingId').textContent = result.trackingId;
                document.getElementById('downloadPdf').href = result.pdfUrl;
                formContainer.style.display = 'none';
                successScreen.style.display = 'block';
            } else {
                alert(`حدث خطأ: ${result.error}`);
            }
        } catch (error) {
            console.error('Submission error:', error);
            alert('فشل الاتصال بالخادم. يرجى المحاولة مرة أخرى.');
        } finally {
            document.querySelector('.loader-wrapper').style.display = 'none';
        }
    });

    // --- إخفاء شاشة التحميل الأولية ---
    window.addEventListener('load', () => {
        document.querySelector('.loader-wrapper').classList.add('fade-out');
    });

    // --- بدء تشغيل الخطوة الأولى ---
    showStep(currentStep);
});