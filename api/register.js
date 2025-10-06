import formidable from 'formidable';
import fs from 'fs';
import fetch from 'node-fetch';
import jsPDF from 'jspdf';

export const config = {
    api: {
        bodyParser: false,
    },
};

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ success: false, error: 'Method Not Allowed' });
    }

    const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
    const CHAT_ID = process.env.TELEGRAM_CHAT_ID;

    if (!BOT_TOKEN || !CHAT_ID) {
        return res.status(500).json({ success: false, error: 'Server configuration error.' });
    }

    try {
        const data = await new Promise((resolve, reject) => {
            const form = formidable({});
            form.parse(req, (err, fields, files) => {
                if (err) reject(err);
                resolve({ fields, files });
            });
        });

        const { fields, files } = data;
        const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
        const trackingId = `TRK-${Date.now()}`;

        // بناء الوسومات
        const year = fields.studyYear[0];
        const fees = fields.fees[0];
        const hashtagYear = year.replace(/\s+/g, '_').replace(/إ/g, 'a').replace(/أ/g, 'a').replace(/ة/g, 'h');
        const hashtagFees = `#مصروفات_${fees}`;

        const caption = `
🎓 **تسجيل طالب جديد - School Master**

🆔 **رقم المتابعة:** ${trackingId}
👤 **الاسم:** ${fields.fullName[0]}
🆔 **الرقم القومي:** ${fields.nationalId[0]}
📅 **تاريخ الميلاد:** ${fields.birthDate[0]}
🌍 **الجنسية:** ${fields.nationality[0]}
📚 **السنة الدراسية:** ${year}
💰 **المصروفات:** ${fees} ج.م
📞 **الهاتف:** ${fields.phone[0]}
📧 **البريد الإلكتروني:** ${fields.email[0]}
📍 **العنوان:** ${fields.address[0]}
📍 **الإحداثيات:** ${fields.coordinates[0]}
🌐 **IP Address:** ${ip}

 ${hashtagYear} ${hashtagFees}
        `.trim();

        // إرسال الصورة والبيانات إلى تيليجرام
        const photoPath = files.studentPhoto[0].filepath;
        const photoBuffer = fs.readFileSync(photoPath);

        const telegramFormData = new FormData();
        telegramFormData.append('chat_id', CHAT_ID);
        telegramFormData.append('photo', photoBuffer, { filename: 'student-photo.jpg' });
        telegramFormData.append('caption', caption);
        telegramFormData.append('parse_mode', 'Markdown');

        const telegramResponse = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
            method: 'POST',
            body: telegramFormData,
        });
        
        const telegramResult = await telegramResponse.json();
        if (!telegramResult.ok) {
            throw new Error(telegramResult.description);
        }

        // توليد إيصال PDF
        const doc = new jsPDF();
        doc.setFont('Cairo'); // تأكد من أن الخط مدعوم أو استخدم بديل
        doc.text(20, 20, 'School Master - إيصال التسجيل');
        doc.text(20, 30, `رقم المتابعة: ${trackingId}`);
        doc.text(20, 40, `الاسم: ${fields.fullName[0]}`);
        doc.text(20, 50, `السنة الدراسية: ${year}`);
        doc.text(20, 60, `المصروفات: ${fees} ج.م`);
        const pdfBytes = doc.output('arraybuffer');
        const pdfBase64 = Buffer.from(pdfBytes).toString('base64');
        const pdfUrl = `data:application/pdf;base64,${pdfBase64}`;

        // حذف الصورة من الخادم
        fs.unlinkSync(photoPath);

        res.status(200).json({ success: true, trackingId, pdfUrl });

    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, error: error.message });
    }
}