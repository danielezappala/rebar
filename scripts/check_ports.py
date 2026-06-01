import socket
import os

def is_port_in_use(port):
    # Prova a connettersi sia su 127.0.0.1 che su localhost per essere sicuri
    for host in ['127.0.0.1', 'localhost']:
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
                s.settimeout(0.1)
                if s.connect_ex((host, port)) == 0:
                    return True
        except:
            continue
    
    # Prova anche ad aprire un server sulla porta: se fallisce, è occupata
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.bind(('0.0.0.0', port))
            return False
    except:
        return True

def find_free_port(start_port):
    port = start_port
    while is_port_in_use(port):
        print(f"Porta {port} occupata, provo la successiva...")
        port += 1
    return port

def update_env_file(backend_port, frontend_port):
    env_file = ".env"
    content = ""
    if os.path.exists(env_file):
        with open(env_file, "r") as f:
            content = f.read()
    elif os.path.exists(".env.example"):
        with open(".env.example", "r") as f:
            content = f.read()

    new_lines = []
    found_backend = False
    found_frontend = False
    
    lines = content.splitlines() if content else []
    for line in lines:
        if line.startswith("BACKEND_PORT="):
            new_lines.append(f"BACKEND_PORT={backend_port}")
            found_backend = True
        elif line.startswith("FRONTEND_PORT="):
            new_lines.append(f"FRONTEND_PORT={frontend_port}")
            found_frontend = True
        else:
            new_lines.append(line)
            
    if not found_backend:
        new_lines.append(f"BACKEND_PORT={backend_port}")
    if not found_frontend:
        new_lines.append(f"FRONTEND_PORT={frontend_port}")
        
    with open(env_file, "w") as f:
        f.write("\n".join(new_lines) + "\n")
    
    print(f"✅ Configurazione aggiornata:")
    print(f"   - Backend: {backend_port}")
    print(f"   - Frontend: {frontend_port}")

if __name__ == "__main__":
    # 8000-8009: Docker interno e Colima SSH mux — partiamo da 8010
    # 5173-5176: Vite di altri progetti e Colima SSH mux — partiamo da 5177
    b_port = find_free_port(8010)
    f_port = find_free_port(5177)
    update_env_file(b_port, f_port)
