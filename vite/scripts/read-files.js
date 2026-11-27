import fs from "node:fs";
import path from "node:path";

// Daftar folder target yang ingin dibaca
const targetDirs = [
    "src",
];
const outputFile = "./codebase-dump.txt";

// Fungsi rekursif untuk membaca semua file di dalam folder
function walkDir(dir, fileList = []) {
    if (!fs.existsSync(dir)) return fileList;
    const files = fs.readdirSync(dir);
    files.forEach((file) => {
        const filePath = path.join(dir, file);
        if (fs.statSync(filePath).isDirectory()) {
            fileList = walkDir(filePath, fileList);
        } else {
            fileList.push(filePath);
        }
    });
    return fileList;
}

let combinedContent = "";

targetDirs.forEach((dir) => {
    const files = walkDir(dir);
    files.forEach((file) => {
        try {
            const content = fs.readFileSync(file, "utf-8");
            combinedContent += `\n\n========================================\n`;
            combinedContent += `FILE: ${file}\n`;
            combinedContent += `========================================\n\n`;
            combinedContent += content;
        } catch (err) {
            console.error(`Gagal membaca file ${file}:`, err.message);
        }
    });
});

// Simpan hasilnya ke file output
fs.writeFileSync(outputFile, combinedContent, "utf-8");
console.log(`âœ… Berhasil! Semua isi file dari lib dan src telah digabung ke: ${outputFile}`);
