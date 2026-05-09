const {
  Client,
  GatewayIntentBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  Events,
  EmbedBuilder
} = require("discord.js");

const fs = require("fs");

// --- AYARLAR ---
// ⚠️ NOT: Güvenliğin için tokenini kimseyle paylaşma.
const PANEL_ROLE = "1495151453260480632";
const QUERY_ROLE = "1494597907548995604";
const LOG_KANAL_ID = "1502547301556551680";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers
  ]
});

// --- VERİ OKUMA FONKSİYONU ---
function loadData() {
  try {
    const raw1 = fs.readFileSync("./data1.json", "utf8");
    const raw2 = fs.readFileSync("./data2.json", "utf8");
    const data1 = JSON.parse(raw1);
    const data2 = JSON.parse(raw2);
    const allData = [...data1, ...data2];
    console.log(` Toplam ${allData.length} kayıt yüklendi.`);
    return allData;
  } catch (err) {
    console.log("❌ HATA: Veri dosyaları (data1.json / data2.json) bulunamadı veya okunamadı.");
    return [];
  }
}

// BOT HAZIR OLDUĞUNDA
client.once("ready", () => {
  console.log(` ${client.user.tag} olarak giriş yapıldı! Sistem hazır.`);
});

// --- !panel KOMUTU ---
client.on("messageCreate", async (message) => {
  if (message.author.bot) return;

  if (message.content === "!panel") {
    // Yetki Kontrolü
    if (!message.member.roles.cache.has(PANEL_ROLE)) {
      return message.reply(" Bu komutu kullanmak için gerekli yetkiye sahip değilsiniz.");
    }

    // Gelişmiş Embed Paneli
    const panelEmbed = new EmbedBuilder()
      .setColor("#5865F2")
      .setTitle("🛡️ Veri Sorgulama Sistemi")
      .setDescription(
        "Aşağıdaki butona tıklayarak sistemde kayıtlı olan kullanıcı verilerine ulaşabilirsiniz.\n\n" +
        `**Destek** Destek veya bot altyapıları için <@${message.author.id}> DM üzerinden ulaşabilirsiniz`
      )
      .addFields(
        { name: " Nasıl Sorgulanır?", value: "Butona basın ve açılan kutuya geçerli bir Discord ID yazın.", inline: false }
      )
      .setThumbnail(client.user.displayAvatarURL())
      .setFooter({ text: "Sorgu Paneli • Güvenli Sorgulama", iconURL: message.guild.iconURL() })
      .setTimestamp();

    const button = new ButtonBuilder()
      .setCustomId("sorgula")
      .setLabel("Sorgu Başlat")
      .setEmoji("")
      .setStyle(ButtonStyle.Success);

    const row = new ActionRowBuilder().addComponents(button);

    // Kullanıcının yazdığı !panel mesajını siler
    await message.delete().catch(() => null);

    // Paneli gönderir
    message.channel.send({
      embeds: [panelEmbed],
      components: [row]
    });
  }
});

// --- ETKİLEŞİMLER (BUTON VE MODAL) ---
client.on(Events.InteractionCreate, async (interaction) => {

  // --- Buton İşlemleri ---
  if (interaction.isButton()) {
    const member = interaction.guild.members.cache.get(interaction.user.id);

    // Sorgu yetkisi kontrolü
    if (!member.roles.cache.has(QUERY_ROLE)) {
      return interaction.reply({
        content: " Bu sistemi kullanmak için yetkiniz bulunmamaktadır.",
        ephemeral: true
      });
    }

    if (interaction.customId === "sorgula") {
      const modal = new ModalBuilder()
        .setCustomId("idmodal")
        .setTitle("Sistem Sorgulama Ekranı");

      const input = new TextInputBuilder()
        .setCustomId("discordid")
        .setLabel("Sorgulanacak Discord ID")
        .setStyle(TextInputStyle.Short)
        .setPlaceholder("Örn: 483123456789012345")
        .setMinLength(15)
        .setMaxLength(22)
        .setRequired(true);

      const firstActionRow = new ActionRowBuilder().addComponents(input);
      modal.addComponents(firstActionRow);

      await interaction.showModal(modal);
    }
  }

  // --- Modal (Form) Gönderme İşlemleri ---
  if (interaction.isModalSubmit()) {
    if (interaction.customId === "idmodal") {
      const id = interaction.fields.getTextInputValue("discordid").trim();
      const data = loadData();
      const found = data.find(x => String(x.discord_id).trim() === String(id).trim());

      // Log Kanalına Rapor Gönder
      const logKanali = interaction.guild.channels.cache.get(LOG_KANAL_ID);
      if (logKanali) {
        const logEmbed = new EmbedBuilder()
          .setColor(found ? "#00FF00" : "#FF0000")
          .setTitle("📋 Sorgu Kaydı")
          .addFields(
            { name: "👤 Sorgulayan", value: `${interaction.user.tag}\n(\`${interaction.user.id}\`)`, inline: true },
            { name: "🔍 Aranan ID", value: `\`${id}\``, inline: true },
            { name: "📊 Durum", value: found ? "✅ Kayıt Bulundu" : "❌ Kayıt Bulunamadı", inline: false }
          )
          .setTimestamp();

        logKanali.send({ embeds: [logEmbed] });
      }

      // Kullanıcıya Yanıt Verme
      if (found) {
        try {
          const dmEmbed = new EmbedBuilder()
            .setColor("#00FF00")
            .setTitle("✅ Sorgu Sonucu Başarılı")
            .setDescription(`Aramış olduğunuz \`${id}\` ID'sine ait bilgiler aşağıdadır:`)
            .addFields(
              { name: "🆔 Discord ID", value: `\`${found.discord_id}\``, inline: false },
              { name: "📧 E-posta", value: `\`${found.email}\``, inline: true },
              { name: "🌐 IP Adresi", value: `\`${found.ip}\``, inline: true }
            )
            .setFooter({ text: "Gizli Bilgi • Kimseyle Paylaşmayınız" })
            .setTimestamp();

          await interaction.user.send({ embeds: [dmEmbed] });

          return interaction.reply({
            content: "✅ Bilgiler başarıyla bulundu ve DM kutunuza iletildi.",
            ephemeral: true
          });
        } catch {
          return interaction.reply({
            content: "⚠️ Kayıt bulundu ancak **DM kutunuz kapalı** olduğu için mesaj gönderilemedi.",
            ephemeral: true
          });
        }
      } else {
        return interaction.reply({
          content: "❌ Girdiğiniz ID ile eşleşen herhangi bir veri bulunamadı.",
          ephemeral: true
        });
      }
    }
  }
});

const TOKEN = process.env.TOKEN;