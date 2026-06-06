const fs = require("fs");
const {
    joinVoiceChannel,
    VoiceConnectionStatus,
    entersState
} = require("@discordjs/voice");

module.exports = (client) => {

const LOG_CHANNEL = "1479261311635554435";
const VOICE_CHANNEL_ID = "1476321416470335659";

const WARN_LIMIT = 3;
const TIMEOUT = 10 * 60 * 1000;

let warns = {};

if (fs.existsSync("./warns.json")) {
    warns = JSON.parse(fs.readFileSync("./warns.json"));
}

function save() {
    fs.writeFileSync("./warns.json", JSON.stringify(warns, null, 2));
}

// BOT ENTRA AUTOMATICAMENTE NA CALL
client.once("ready", async () => {

    console.log(`${client.user.tag} online!`);

    const channel = client.channels.cache.get(VOICE_CHANNEL_ID);

    if (!channel) {
        console.log("Canal de voz não encontrado.");
        return;
    }

    function connectVoice() {
        const connection = joinVoiceChannel({
            channelId: channel.id,
            guildId: channel.guild.id,
            adapterCreator: channel.guild.voiceAdapterCreator,
            selfDeaf: true,
            selfMute: true
        });

        connection.on(VoiceConnectionStatus.Disconnected, async () => {
            try {
                await Promise.race([
                    entersState(connection, VoiceConnectionStatus.Signalling, 5000),
                    entersState(connection, VoiceConnectionStatus.Connecting, 5000),
                ]);
            } catch {
                connection.destroy();
                setTimeout(connectVoice, 5000);
            }
        });

        console.log("✅ Conectado na call.");
    }

    connectVoice();
});

client.on("messageCreate", async (message) => {

    if (!message.guild) return;
    if (message.author.bot) return;
    if (!message.content.startsWith("!")) return;

    const args = message.content.split(" ");
    const command = args.shift().toLowerCase();

    const log = message.guild.channels.cache.get(LOG_CHANNEL);

    if (command === "!warn") {

        if (!message.member.permissions.has("ModerateMembers"))
            return message.reply("❌ Você não tem permissão.");

        const user = message.mentions.members.first();
        if (!user) return message.reply("❌ Marque um usuário.");

        if (user.permissions.has("Administrator"))
            return message.reply("❌ Não pode warnar um admin.");

        const reason = args.slice(1).join(" ") || "Sem motivo";

        if (!warns[user.id]) warns[user.id] = [];

        warns[user.id].push({
            reason: reason,
            mod: message.author.id,
            date: Date.now()
        });

        save();

        message.reply(`⚠️ ${user.user.tag} recebeu um warn.\nMotivo: **${reason}**`);

        if (log) {
            log.send(
`⚠️ **WARN**
👤 Usuário: ${user}
🛠️ Mod: ${message.author}
📄 Motivo: ${reason}
📊 Total: ${warns[user.id].length}/${WARN_LIMIT}`
            );
        }

        if (warns[user.id].length >= WARN_LIMIT) {

            try {

                await user.timeout(
                    TIMEOUT,
                    "Limite de warns atingido"
                );

                if (log) {
                    log.send(
`⛓️ ${user} recebeu **timeout de 10 minutos** por atingir ${WARN_LIMIT} warns.`
                    );
                }

                warns[user.id] = [];
                save();

            } catch (err) {
                console.log(err);
            }
        }
    }

    if (command === "!warnings") {

        const user = message.mentions.members.first();
        if (!user) return message.reply("Marque um usuário.");

        if (!warns[user.id] || warns[user.id].length === 0)
            return message.reply("✅ Esse usuário não tem warns.");

        let list = warns[user.id]
            .map((w, i) =>
                `${i + 1}. Motivo: **${w.reason}** | Mod: <@${w.mod}>`
            )
            .join("\n");

        message.reply(
`📊 Warns de ${user.user.tag}

${list}`
        );
    }

    if (command === "!unwarn") {

        if (!message.member.permissions.has("ModerateMembers"))
            return message.reply("❌ Sem permissão.");

        const user = message.mentions.members.first();
        if (!user) return message.reply("Marque um usuário.");

        if (!warns[user.id] || warns[user.id].length === 0)
            return message.reply("Esse usuário não tem warns.");

        warns[user.id].pop();
        save();

        message.reply(
            `✅ Um warn removido de ${user.user.tag}`
        );
    }

    if (command === "!clearwarn") {

        if (!message.member.permissions.has("Administrator"))
            return message.reply("❌ Apenas admins.");

        const user = message.mentions.members.first();
        if (!user) return message.reply("Marque um usuário.");

        warns[user.id] = [];
        save();

        message.reply(
            `🧹 Warns de ${user.user.tag} foram limpos.`
        );
    }

});

};
